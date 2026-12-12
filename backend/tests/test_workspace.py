"""Tests for the endpoints and behaviours added in the React rebuild."""
import base64
import json
import os
import sys
import tempfile
import threading
import io
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import Mock, patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


class WorkspaceApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_db_path = server.DB_PATH
        self.original_dist = server.FRONTEND_DIST
        server.DB_PATH = Path(self.temp_dir.name) / "workspace-test.db"
        server.FRONTEND_DIST = Path(self.temp_dir.name) / "dist"
        server.initialize_database()
        self.http_server = ThreadingHTTPServer(("127.0.0.1", 0), server.ResearchMateHandler)
        self.thread = threading.Thread(target=self.http_server.serve_forever, daemon=True)
        self.thread.start()
        self.base_url = f"http://127.0.0.1:{self.http_server.server_port}"
        self.auth_cookie = None
        status, _, headers = self.call(
            "/api/auth/register",
            "POST",
            {"email": "workspace-test@example.com", "password": "researchmate-test-pass"},
            authenticated=False,
        )
        if status != 201:
            raise AssertionError("Could not create the workspace API test account.")
        self.auth_cookie = headers["Set-Cookie"].split(";", 1)[0]

    def tearDown(self) -> None:
        self.http_server.shutdown()
        self.http_server.server_close()
        self.thread.join(timeout=5)
        server.DB_PATH = self.original_db_path
        server.FRONTEND_DIST = self.original_dist
        self.temp_dir.cleanup()

    def call(self, path, method="GET", payload=None, raw=False, authenticated=True, extra_headers=None):
        body = None if payload is None else json.dumps(payload).encode("utf-8")
        headers = {"Content-Type": "application/json"}
        if authenticated and self.auth_cookie:
            headers["Cookie"] = self.auth_cookie
        headers.update(extra_headers or {})
        request = Request(
            f"{self.base_url}{path}", data=body, method=method,
            headers=headers,
        )
        try:
            with urlopen(request, timeout=5) as response:
                data = response.read()
                return response.status, (data if raw else json.loads(data)), response.headers
        except HTTPError as error:
            data = error.read()
            return error.code, (data if raw else json.loads(data)), error.headers

    def make_project(self, title="Sleep study"):
        status, result, _ = self.call("/api/projects", "POST", {"title": title})
        self.assertEqual(status, 201)
        return result["project"]["id"]

    @staticmethod
    def text_pdf(text):
        escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        stream = f"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET".encode("ascii")
        objects = [
            b"<< /Type /Catalog /Pages 2 0 R >>",
            b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
            b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream",
        ]
        pdf = bytearray(b"%PDF-1.4\n")
        offsets = [0]
        for object_id, content in enumerate(objects, start=1):
            offsets.append(len(pdf))
            pdf.extend(f"{object_id} 0 obj\n".encode())
            pdf.extend(content)
            pdf.extend(b"\nendobj\n")
        xref_offset = len(pdf)
        pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode())
        pdf.extend(b"0000000000 65535 f \n")
        for offset in offsets[1:]:
            pdf.extend(f"{offset:010d} 00000 n \n".encode())
        pdf.extend(
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_offset}\n%%EOF\n".encode()
        )
        return bytes(pdf)

    # ----- project editing -----
    def test_project_can_be_edited_in_full(self):
        project_id = self.make_project()
        status, result, _ = self.call(f"/api/projects/{project_id}", "PUT", {
            "title": "Sleep and memory", "researchArea": "Psychology",
            "description": "RQ", "status": "paused", "dueDate": "2031-04-01",
        })
        self.assertEqual(status, 200)
        project = result["project"]
        self.assertEqual(project["title"], "Sleep and memory")
        self.assertEqual(project["status"], "paused")
        self.assertEqual(project["dueDate"], "2031-04-01")

    def test_project_edit_validates_input_and_missing_project(self):
        project_id = self.make_project()
        status, _, _ = self.call(f"/api/projects/{project_id}", "PUT", {"title": "x", "status": "nope"})
        self.assertEqual(status, 400)
        status, _, _ = self.call(f"/api/projects/{project_id}", "PUT", {"title": ""})
        self.assertEqual(status, 400)
        status, _, _ = self.call("/api/projects/999", "PUT", {"title": "Ghost"})
        self.assertEqual(status, 404)

    def test_project_workspace_connects_research_tools_and_tracks_milestones(self):
        project_id = self.make_project("Student wellbeing")
        brief = {
            "topic": "Social media use and student wellbeing",
            "background": "Students use social platforms daily.",
            "problem": "The relationship is unclear in this setting.",
            "objectives": "Measure use and wellbeing.",
            "questions": "How is use associated with wellbeing?",
            "hypotheses": "Higher use is associated with lower wellbeing.",
            "location": "Main campus",
            "targetPopulation": "Undergraduate students",
        }
        status, result, _ = self.call(
            f"/api/projects/{project_id}/workspace",
            "PATCH",
            {"researchContext": brief},
        )
        self.assertEqual(status, 200)
        self.assertEqual(result["workspace"]["researchContext"], brief)

        self.assertEqual(self.call("/api/documents", "POST", {
            "title": "Proposal draft", "content": "<p>Study plan</p>",
            "projectId": project_id,
        })[0], 201)
        status, reference, _ = self.call("/api/references", "POST", {
            "title": "Student social media use",
            "authors": "Research Group",
            "year": "2025",
            "projectId": project_id,
        })
        self.assertEqual(status, 201)
        self.assertEqual(reference["reference"]["projectId"], project_id)
        status, filtered, _ = self.call(f"/api/references?projectId={project_id}")
        self.assertEqual(status, 200)
        self.assertEqual([item["id"] for item in filtered["references"]], [reference["reference"]["id"]])

        status, questionnaire, _ = self.call("/api/questionnaires", "POST", {
            "title": "Wellbeing survey",
            "projectId": project_id,
            "items": [{
                "prompt": "How often do you use social media?",
                "type": "text",
                "required": True,
            }],
        })
        self.assertEqual(status, 201)
        questionnaire_id = questionnaire["questionnaire"]["id"]
        self.assertEqual(self.call(
            f"/api/questionnaires/{questionnaire_id}/responses",
            "POST",
            {"answers": {"1": "Every day"}},
        )[0], 201)
        self.assertEqual(self.call("/api/datasets", "POST", {
            "sourceName": "survey.csv",
            "projectId": project_id,
            "csv": "hours,score\n2,6\n4,4\n",
        })[0], 201)
        methodology_payload = {
            "title": "Social media study methodology",
            "projectId": project_id,
            "information": {**brief, "topic": brief["topic"]},
            "sections": {"design": "A cross-sectional survey design."},
            "messages": [],
        }
        self.assertEqual(self.call("/api/methodologies", "POST", methodology_payload)[0], 201)

        _, conversation, _ = self.call("/api/assistant/conversations", "POST", {
            "projectId": project_id,
        })
        with patch.object(server, "gemini_answer", return_value="Use cautious interpretation.") as generate:
            status, _, _ = self.call(
                f"/api/assistant/conversations/{conversation['conversation']['id']}/messages",
                "POST",
                {"question": "How should I interpret my study data?"},
            )
        self.assertEqual(status, 200)
        context = generate.call_args.args[1]
        self.assertEqual(context["researchBrief"]["objectives"], brief["objectives"])
        self.assertIn("cross-sectional", context["methodology"]["sections"]["design"])
        self.assertEqual(context["references"][0]["title"], "Student social media use")
        self.assertIn("How often do you use social media?", context["questionnaires"][0]["questions"])
        self.assertEqual(context["datasets"][0]["rowCount"], 2)

        status, result, _ = self.call(f"/api/projects/{project_id}/workspace")
        self.assertEqual(status, 200)
        workspace = result["workspace"]
        self.assertEqual(len(workspace["milestones"]), len(server.PROJECT_STAGE_DEFINITIONS))
        self.assertEqual(workspace["resources"]["documents"]["count"], 1)
        self.assertEqual(workspace["resources"]["references"]["count"], 1)
        self.assertEqual(workspace["resources"]["questionnaires"]["responses"], 1)
        self.assertEqual(workspace["resources"]["datasets"]["rows"], 3)
        self.assertEqual(workspace["resources"]["methodologies"]["count"], 1)
        self.assertEqual(workspace["resources"]["conversations"]["count"], 1)
        status, milestone, _ = self.call(
            f"/api/projects/{project_id}/milestones/topic",
            "PATCH",
            {"status": "completed", "dueDate": "2032-05-01"},
        )
        self.assertEqual(status, 200)
        self.assertEqual(milestone["milestone"]["status"], "completed")
        status, result, _ = self.call(f"/api/projects/{project_id}/workspace")
        topic_milestone = next(
            item for item in result["workspace"]["milestones"]
            if item["stageKey"] == "topic"
        )
        self.assertEqual(topic_milestone["dueDate"], "2032-05-01")
        self.assertIsNotNone(topic_milestone["completedAt"])

    def test_public_questionnaire_collects_validated_answers_and_revokes_link(self):
        project_id = self.make_project("Public survey")
        status, result, _ = self.call("/api/questionnaires", "POST", {
            "title": "Study tools survey",
            "projectId": project_id,
            "consent": "Participation is voluntary.",
            "settings": {"anonymous": True, "preventDuplicates": False},
            "items": [
                {
                    "id": 10, "prompt": "Have you used a study app?",
                    "type": "multiple_choice", "options": ["Yes", "No"],
                    "required": True, "objective": "Measure app use",
                },
                {
                    "id": 11, "prompt": "Which app did you use?",
                    "type": "short_text", "required": True,
                    "branch": {"questionId": 10, "equals": "Yes"},
                },
                {
                    "id": 12, "prompt": "Which features matter?",
                    "type": "checkboxes", "options": ["Reminders", "Planning"],
                    "required": False,
                },
            ],
        })
        self.assertEqual(status, 201)
        questionnaire_id = result["questionnaire"]["id"]
        status, link, _ = self.call(
            f"/api/questionnaires/{questionnaire_id}/share",
            "POST",
            {"passwordProtected": False},
        )
        self.assertEqual(status, 201)
        token = link["share"]["token"]
        public_path = f"/api/public-questionnaires/{token}"
        status, public, _ = self.call(public_path, authenticated=False)
        self.assertEqual(status, 200)
        self.assertEqual(public["questionnaire"]["title"], "Study tools survey")

        response_path = f"{public_path}/responses"
        status, missing_consent, _ = self.call(
            response_path,
            "POST",
            {"answers": {"10": "No", "11": "", "12": ["Planning"]}},
            authenticated=False,
        )
        self.assertEqual(status, 400)
        self.assertIn("consent", missing_consent["error"].lower())

        status, invalid_branch, _ = self.call(
            response_path,
            "POST",
            {
                "consentAccepted": True,
                "answers": {"10": "No", "11": "Hidden answer", "12": ["Planning"]},
            },
            authenticated=False,
        )
        self.assertEqual(status, 400)
        self.assertIn("response path", invalid_branch["error"])

        status, submitted, _ = self.call(
            response_path,
            "POST",
            {
                "consentAccepted": True,
                "answers": {"10": "No", "11": "", "12": ["Planning"]},
                "respondent": {"name": "Should not be stored"},
            },
            authenticated=False,
        )
        self.assertEqual(status, 201)
        self.assertTrue(submitted["submitted"])

        status, _, _ = self.call(
            response_path,
            "POST",
            {
                "consentAccepted": True,
                "answers": {"10": "Yes", "11": "A planning app", "12": ["Reminders"]},
            },
            authenticated=False,
        )
        self.assertEqual(status, 201)

        status, stored, _ = self.call(
            f"/api/questionnaires/{questionnaire_id}/responses"
        )
        self.assertEqual(status, 200)
        response = stored["responses"][0]
        self.assertIsNone(response["respondentName"])
        self.assertEqual(response["answers"][0]["questionId"], 10)
        self.assertEqual(response["answers"][0]["objective"], "Measure app use")
        self.assertEqual(response["answers"][1]["answer"], "A planning app")
        self.assertEqual(response["answers"][2]["answer"], ["Reminders"])

        status, datasets, _ = self.call(f"/api/datasets?projectId={project_id}")
        self.assertEqual(status, 200)
        self.assertEqual(len(datasets["datasets"]), 1)
        self.assertEqual(datasets["datasets"][0]["rowCount"], 2)
        self.assertEqual(datasets["datasets"][0]["projectId"], project_id)

        status, _, _ = self.call(
            f"/api/questionnaires/{questionnaire_id}/share",
            "DELETE",
            authenticated=True,
        )
        self.assertEqual(status, 200)
        status, unavailable, _ = self.call(public_path, authenticated=False)
        self.assertEqual(status, 404)
        self.assertIn("unavailable", unavailable["error"])

    def test_password_protected_duplicate_prevention_uses_browser_cookie(self):
        status, result, _ = self.call("/api/questionnaires", "POST", {
            "title": "Protected response test",
            "settings": {"anonymous": True, "preventDuplicates": True},
            "items": [{
                "prompt": "How often do you read?",
                "type": "short_text",
                "required": True,
            }],
        })
        self.assertEqual(status, 201)
        questionnaire_id = result["questionnaire"]["id"]
        status, result, _ = self.call(
            f"/api/questionnaires/{questionnaire_id}/share",
            "POST",
            {"passwordProtected": True, "password": "secure-survey-pass"},
        )
        self.assertEqual(status, 201)
        token = result["share"]["token"]
        public_path = f"/api/public-questionnaires/{token}"
        response_path = f"{public_path}/responses"

        status, locked, _ = self.call(public_path, authenticated=False)
        self.assertEqual(status, 200)
        self.assertTrue(locked["requiresPassword"])

        status, _, headers = self.call(
            f"{public_path}/access",
            "POST",
            {"password": "secure-survey-pass"},
            authenticated=False,
        )
        self.assertEqual(status, 200)
        access_cookie = headers["Set-Cookie"].split(";", 1)[0]
        status, _, headers = self.call(
            public_path,
            authenticated=False,
            extra_headers={"Cookie": access_cookie},
        )
        self.assertTrue(headers.get("Set-Cookie"))
        participant_cookie = headers["Set-Cookie"].split(";", 1)[0]
        cookies = f"{access_cookie}; {participant_cookie}"
        status, _, _ = self.call(
            response_path,
            "POST",
            {"answers": {"1": "Often"}},
            authenticated=False,
            extra_headers={"Cookie": cookies},
        )
        self.assertEqual(status, 201)

        request = Request(
            f"{self.base_url}{response_path}",
            data=json.dumps({"answers": {"1": "Often"}}).encode("utf-8"),
            method="POST",
            headers={"Content-Type": "application/json", "Cookie": cookies},
        )
        try:
            with urlopen(request, timeout=5) as response:
                status = response.status
        except HTTPError as error:
            status = error.code
        self.assertEqual(status, 409)

    def test_project_workspace_validates_updates_and_isolates_accounts(self):
        project_id = self.make_project()
        status, _, _ = self.call(
            f"/api/projects/{project_id}/workspace",
            "PATCH",
            {"researchContext": {"topic": 12}},
        )
        self.assertEqual(status, 400)
        status, _, _ = self.call(
            f"/api/projects/{project_id}/milestones/topic",
            "PATCH",
            {"status": "done", "dueDate": "2030-01-01"},
        )
        self.assertEqual(status, 400)
        status, _, _ = self.call(
            f"/api/projects/{project_id}/milestones/topic",
            "PATCH",
            {"status": "completed", "dueDate": "tomorrow"},
        )
        self.assertEqual(status, 400)

        status, _, headers = self.call(
            "/api/auth/register",
            "POST",
            {"email": "other-workspace@example.com", "password": "other-workspace-password"},
            authenticated=False,
        )
        self.assertEqual(status, 201)
        original_cookie = self.auth_cookie
        self.auth_cookie = headers["Set-Cookie"].split(";", 1)[0]
        try:
            status, _, _ = self.call(f"/api/projects/{project_id}/workspace")
            self.assertEqual(status, 404)
            self.assertEqual(self.call(f"/api/references?projectId={project_id}")[1]["references"], [])
        finally:
            self.auth_cookie = original_cookie

    def test_project_workspace_filters_methodology_drafts_and_conversations(self):
        project_id = self.make_project("Project-scoped study")
        other_project_id = self.make_project("Another study")
        for title, linked_project_id in (
            ("Linked methodology", project_id),
            ("Other methodology", other_project_id),
            ("Unlinked methodology", None),
        ):
            status, _, _ = self.call("/api/methodologies", "POST", {
                "title": title,
                "projectId": linked_project_id,
                "information": {"topic": title},
                "sections": {},
                "messages": [],
            })
            self.assertEqual(status, 201)
        for linked_project_id in (project_id, other_project_id, None):
            status, _, _ = self.call("/api/assistant/conversations", "POST", {
                "projectId": linked_project_id,
            })
            self.assertEqual(status, 201)

        status, result, _ = self.call(f"/api/methodologies?projectId={project_id}")
        self.assertEqual(status, 200)
        self.assertEqual([draft["title"] for draft in result["methodologies"]], ["Linked methodology"])
        status, result, _ = self.call(f"/api/assistant/conversations?projectId={project_id}")
        self.assertEqual(status, 200)
        self.assertEqual(len(result["conversations"]), 1)
        self.assertEqual(result["conversations"][0]["projectId"], project_id)

        for endpoint in ("/api/methodologies", "/api/assistant/conversations"):
            status, _, _ = self.call(f"{endpoint}?projectId=0")
            self.assertEqual(status, 400)

    def test_reference_metadata_discovery_and_bibliography_import(self):
        project_id = self.make_project("Reference integration")
        status, result, _ = self.call("/api/references", "POST", {
            "title": "Original title",
            "authors": "Ada Author",
            "type": "article",
            "year": "2023",
            "doi": "10.1000/example",
            "journal": "Research Journal",
            "volume": "8",
            "issue": "2",
            "pages": "20-29",
            "publisher": "Academic Press",
            "keywords": "methods; evidence",
            "tags": "methodology; core",
            "notes": "Check the sample limitations.",
            "projectId": project_id,
        })
        self.assertEqual(status, 201)
        reference_id = result["reference"]["id"]
        self.assertEqual(result["reference"]["journal"], "Research Journal")
        self.assertEqual(result["reference"]["tags"], "methodology; core")

        updated_payload = {
            **result["reference"],
            "title": "Updated title",
        }
        status, result, _ = self.call(f"/api/references/{reference_id}", "PUT", updated_payload)
        self.assertEqual(status, 200)
        self.assertEqual(result["reference"]["title"], "Updated title")
        self.assertEqual(result["reference"]["doi"], "10.1000/example")

        crossref_item = {
            "title": ["Metadata title"],
            "author": [{"given": "Sam", "family": "Scholar"}],
            "type": "journal-article",
            "published-print": {"date-parts": [[2024, 3]]},
            "container-title": ["Verified Journal"],
            "volume": "12",
            "issue": "1",
            "page": "4-16",
            "publisher": "Publisher",
            "DOI": "10.1000/verified",
            "URL": "https://doi.org/10.1000/verified",
        }
        with patch("httpx.get") as request:
            response = Mock()
            response.json.return_value = {"message": crossref_item}
            response.raise_for_status.return_value = None
            request.return_value = response
            status, result, _ = self.call("/api/references/metadata", "POST", {
                "identifier": "https://doi.org/10.1000/verified",
            })
        self.assertEqual(status, 200)
        self.assertEqual(result["publication"]["journal"], "Verified Journal")
        self.assertEqual(result["publication"]["year"], "2024")
        self.assertEqual(request.call_args.args[0], "https://api.crossref.org/works/10.1000/verified")

        openalex = {
            "results": [{
                "title": "Search result",
                "doi": "https://doi.org/10.1000/search",
                "authorships": [{"author": {"display_name": "A. Researcher"}}],
                "publication_year": 2022,
                "type": "article",
                "primary_location": {"source": {"display_name": "Indexed Journal"}},
                "biblio": {"volume": "4", "issue": "1", "first_page": "10", "last_page": "18"},
                "abstract_inverted_index": {"Evidence": [0], "matters.": [1]},
                "keywords": [],
            }],
        }
        crossref_search = {
            "message": {"items": [{
                **crossref_item,
                "title": ["Search result"],
                "DOI": "10.1000/search",
                "published-print": {"date-parts": [[2022]]},
            }]},
        }
        semantic = {
            "data": [{
                "title": "Search result",
                "authors": [{"name": "A. Researcher"}],
                "year": 2022,
                "abstract": "Evidence matters.",
                "journal": {"name": "Indexed Journal"},
                "externalIds": {"DOI": "10.1000/search"},
                "publicationTypes": ["JournalArticle"],
            }],
        }
        with patch("httpx.get") as request:
            responses = []
            for body in (openalex, crossref_search, semantic):
                response = Mock()
                response.json.return_value = body
                response.raise_for_status.return_value = None
                responses.append(response)
            request.side_effect = responses
            status, result, _ = self.call("/api/references/search", "POST", {
                "query": "student research methods",
                "limit": 4,
            })
        self.assertEqual(status, 200)
        self.assertEqual(len(result["results"]), 1)
        self.assertEqual(result["results"][0]["source"], "OpenAlex")
        self.assertEqual(result["results"][0]["abstract"], "Evidence matters.")

        ris = "\n".join([
            "TY  - JOUR",
            "TI  - Imported journal paper",
            "AU  - Rowan, R.",
            "PY  - 2021",
            "JO  - Test Journal",
            "DO  - 10.1000/ris",
            "ER  -",
        ])
        status, preview, _ = self.call("/api/references/import/preview", "POST", {
            "format": "ris", "content": ris,
        })
        self.assertEqual(status, 200)
        self.assertEqual(preview["references"][0]["title"], "Imported journal paper")
        status, existing, _ = self.call(f"/api/references?projectId={project_id}")
        self.assertEqual(len(existing["references"]), 1)
        status, result, _ = self.call("/api/references/import", "POST", {
            "format": "ris", "content": ris, "projectId": project_id,
        })
        self.assertEqual(status, 201)
        self.assertEqual(result["references"][0]["projectId"], project_id)
        self.assertEqual(result["references"][0]["doi"], "10.1000/ris")

        bibtex = "@article{sample2020, title={BibTeX Imported}, author={Jane Doe and John Smith}, journal={Bib Journal}, year={2020}, doi={10.1000/bib}}"
        status, result, _ = self.call("/api/references/import", "POST", {
            "format": "bibtex", "content": bibtex, "projectId": project_id,
        })
        self.assertEqual(status, 201)
        self.assertEqual(result["references"][0]["title"], "BibTeX Imported")
        self.assertEqual(result["references"][0]["journal"], "Bib Journal")
        self.assertEqual(result["references"][0]["doi"], "10.1000/bib")

    def test_private_pdf_library_annotations_and_grounded_literature_assistant(self):
        project_id = self.make_project("Paper workspace")
        _, created, _ = self.call("/api/references", "POST", {
            "title": "Evidence and careful comparison",
            "authors": "Researcher, A.",
            "year": "2025",
            "projectId": project_id,
        })
        reference_id = created["reference"]["id"]
        pdf = self.text_pdf("A careful comparison is supported by the extracted study evidence.")
        status, result, _ = self.call(f"/api/references/{reference_id}/pdf", "POST", {
            "fileName": "evidence.pdf",
            "fileBase64": base64.b64encode(pdf).decode("ascii"),
        })
        self.assertEqual(status, 201)
        self.assertEqual(result["pdf"]["pageCount"], 1)
        self.assertTrue(result["pdf"]["searchable"])
        status, workspace, _ = self.call(f"/api/projects/{project_id}/workspace")
        self.assertEqual(status, 200)
        self.assertEqual(workspace["workspace"]["resources"]["references"]["papersWithPdf"], 1)
        self.assertEqual(self.call(f"/api/references/{reference_id}/pdf", raw=True)[0], 200)
        status, result, _ = self.call(f"/api/references/{reference_id}/pdf/text")
        self.assertIn("study evidence", result["pages"][0]["text"])

        status, result, _ = self.call(f"/api/references/{reference_id}/annotations", "POST", {
            "kind": "highlight", "page": 1,
            "quote": "careful comparison",
            "note": "Potentially useful framing.",
        })
        self.assertEqual(status, 201)
        annotation_id = result["annotation"]["id"]
        status, result, _ = self.call(f"/api/references/{reference_id}/annotations")
        self.assertEqual(result["annotations"][0]["quote"], "careful comparison")

        with patch.object(server, "gemini_answer", return_value="The paper supports a cautious comparison [R1, p. 1].") as generate:
            status, result, _ = self.call("/api/references/literature-review", "POST", {
                "referenceIds": [reference_id],
                "question": "Compare the paper's main point.",
            })
        self.assertEqual(status, 200)
        self.assertIn("[R1, p. 1]", result["answer"])
        self.assertEqual(result["sources"][0]["pages"], [1])
        context = generate.call_args.args[1]
        self.assertIn("careful comparison", context["papers"][0]["pages"][0]["text"])
        with patch.object(server, "gemini_answer", return_value="The evidence is clear [R1, p. 99]."):
            status, _, _ = self.call("/api/references/literature-review", "POST", {
                "referenceIds": [reference_id],
                "question": "Compare the paper's main point.",
            })
        self.assertEqual(status, 502)

        status, _, _ = self.call(
            f"/api/references/{reference_id}/annotations/{annotation_id}", "DELETE"
        )
        self.assertEqual(status, 200)
        status, _, _ = self.call(f"/api/references/{reference_id}/pdf", "DELETE")
        self.assertEqual(status, 200)
        self.assertEqual(self.call(f"/api/references/{reference_id}/pdf", raw=True)[0], 404)

        original_cookie = self.auth_cookie
        _, _, headers = self.call(
            "/api/auth/register",
            "POST",
            {"email": "other-reference@example.com", "password": "other-reference-password"},
            authenticated=False,
        )
        self.auth_cookie = headers["Set-Cookie"].split(";", 1)[0]
        try:
            self.assertEqual(self.call(f"/api/references/{reference_id}/pdf/text")[0], 404)
            self.assertEqual(self.call(f"/api/references/{reference_id}/annotations")[0], 404)
        finally:
            self.auth_cookie = original_cookie

    # ----- deletes -----
    def test_deleting_a_project_keeps_its_documents_but_unlinks_them(self):
        project_id = self.make_project()
        status, result, _ = self.call("/api/documents", "POST", {
            "title": "Draft", "content": "hello", "projectId": project_id})
        self.assertEqual(status, 201)
        status, result, _ = self.call(f"/api/projects/{project_id}", "DELETE")
        self.assertEqual((status, result), (200, {"deleted": True}))
        status, result, _ = self.call("/api/documents")
        self.assertEqual(len(result["documents"]), 1)
        self.assertIsNone(result["documents"][0]["projectId"])
        status, _, _ = self.call(f"/api/projects/{project_id}", "DELETE")
        self.assertEqual(status, 404)

    def test_document_dataset_and_conversation_can_be_deleted(self):
        _, doc, _ = self.call("/api/documents", "POST", {"title": "Notes", "content": ""})
        doc_id = doc["document"]["id"]
        self.assertEqual(self.call(f"/api/documents/{doc_id}", "DELETE")[0], 200)
        self.assertEqual(self.call(f"/api/documents/{doc_id}", "DELETE")[0], 404)

        _, ds, _ = self.call("/api/datasets", "POST", {"sourceName": "a.csv", "csv": "a,b\n1,2\n3,4\n"})
        ds_id = ds["dataset"]["id"]
        self.assertEqual(self.call(f"/api/datasets/{ds_id}", "DELETE")[0], 200)
        self.assertEqual(self.call("/api/datasets")[1]["datasets"], [])

        _, conv, _ = self.call("/api/assistant/conversations", "POST", {})
        conv_id = conv["conversation"]["id"]
        self.assertEqual(self.call(f"/api/assistant/conversations/{conv_id}", "DELETE")[0], 200)
        self.assertEqual(self.call(f"/api/assistant/conversations/{conv_id}")[0], 404)

    def test_shared_document_view_edit_comments_and_revocation(self):
        image_id = "123e4567-e89b-42d3-a456-426614174000"
        status, result, _ = self.call(
            "/api/documents", "POST", {
                "title": "Project draft",
                "content": f'<p>Original</p><img src="/api/generated-images/{image_id}">',
            }
        )
        self.assertEqual(status, 201)
        document = result["document"]
        with server.database() as connection:
            connection.execute(
                """
                INSERT INTO generated_images (id, mime_type, image_data, alt_text, created_at)
                VALUES (?, 'image/png', ?, 'Test image', ?)
                """,
                (image_id, b"test-image", server.utc_now()),
            )

        status, result, _ = self.call(
            f"/api/documents/{document['id']}/share", "POST", {"permission": "view"}
        )
        self.assertEqual(status, 201)
        token = result["token"]
        public_path = f"/api/shared-documents/{token}"
        status, _, _ = self.call(
            f"/api/documents/{document['id']}/share", "POST", {"permission": "view"}
        )
        self.assertEqual(status, 409)
        status, result, _ = self.call(public_path, authenticated=False)
        self.assertEqual(status, 200)
        self.assertEqual(result["permission"], "view")
        shared_image = f"/api/shared-documents/{token}/images/{image_id}"
        self.assertIn(shared_image, result["document"]["content"])
        status, image_data, _ = self.call(shared_image, raw=True, authenticated=False)
        self.assertEqual((status, image_data), (200, b"test-image"))

        status, _, _ = self.call(public_path, "PUT", {
            "title": "Changed", "content": "<p>Changed</p>",
            "updatedAt": document["updatedAt"],
        }, authenticated=False)
        self.assertEqual(status, 403)
        status, _, _ = self.call(f"{public_path}/comments", "POST", {
            "authorName": "Teacher", "content": "Please revise this."
        }, authenticated=False)
        self.assertEqual(status, 403)

        status, _, _ = self.call(
            f"/api/documents/{document['id']}/share", "PUT", {"permission": "edit"}
        )
        self.assertEqual(status, 200)
        status, result, _ = self.call(public_path, authenticated=False)
        self.assertEqual(result["permission"], "edit")
        status, result, _ = self.call(public_path, "PUT", {
            "title": "Reviewed draft", "content": f'<p>Corrected</p><img src="{shared_image}">',
            "updatedAt": result["document"]["updatedAt"],
            "reviewerName": "Teacher",
        }, authenticated=False)
        self.assertEqual(status, 201)
        change_id = result["changeRequest"]["id"]
        status, result, _ = self.call(f"/api/documents/{document['id']}/changes")
        self.assertEqual(status, 200)
        self.assertEqual(result["changes"][0]["reviewerName"], "Teacher")
        status, result, _ = self.call(f"/api/documents/{document['id']}/changes/{change_id}")
        self.assertEqual(status, 200)
        self.assertIn({"kind": "removed", "text": "Original"}, result["change"]["diff"])
        self.assertIn({"kind": "added", "text": "Corrected"}, result["change"]["diff"])
        status, result, _ = self.call("/api/documents")
        self.assertEqual(result["documents"][0]["pendingChangeCount"], 1)
        status, result, _ = self.call(public_path, authenticated=False)
        self.assertEqual(result["document"]["title"], "Project draft")
        self.assertEqual(
            result["document"]["content"],
            f'<p>Original</p><img src="/api/shared-documents/{token}/images/{image_id}">',
        )
        status, competing, _ = self.call(public_path, "PUT", {
            "title": "Competing draft", "content": "<p>Alternative</p>",
            "updatedAt": document["updatedAt"], "reviewerName": "Another reviewer",
        }, authenticated=False)
        self.assertEqual(status, 201)
        competing_id = competing["changeRequest"]["id"]
        status, result, _ = self.call("/api/documents")
        self.assertEqual(result["documents"][0]["pendingChangeCount"], 2)

        status, result, _ = self.call(f"{public_path}/comments", "POST", {
            "authorName": "Teacher", "content": "Please revise this."
        }, authenticated=False)
        self.assertEqual(status, 201)
        self.assertEqual(result["comment"]["authorName"], "Teacher")
        status, result, _ = self.call(f"/api/documents/{document['id']}/comments")
        self.assertEqual(result["comments"][0]["content"], "Please revise this.")
        status, result, _ = self.call(public_path, authenticated=False)
        self.assertEqual(result["document"]["title"], "Project draft")
        self.assertIn(shared_image, result["document"]["content"])
        self.assertEqual(len(result["comments"]), 1)
        status, result, _ = self.call(
            f"/api/documents/{document['id']}/changes/{change_id}",
            "POST",
            {"decision": "accept"},
        )
        self.assertEqual(status, 200)
        self.assertEqual(result["document"]["title"], "Reviewed draft")
        status, result, _ = self.call(public_path, authenticated=False)
        self.assertEqual(result["document"]["title"], "Reviewed draft")
        self.assertIn(f"/api/shared-documents/{token}/images/{image_id}", result["document"]["content"])
        status, result, _ = self.call("/api/documents")
        self.assertEqual(result["documents"][0]["title"], "Reviewed draft")
        self.assertEqual(result["documents"][0]["pendingChangeCount"], 1)
        status, _, _ = self.call(
            f"/api/documents/{document['id']}/changes/{competing_id}",
            "POST",
            {"decision": "accept"},
        )
        self.assertEqual(status, 409)
        status, result, _ = self.call(
            f"/api/documents/{document['id']}/changes/{competing_id}"
        )
        self.assertTrue(result["change"]["stale"])
        status, _, _ = self.call(
            f"/api/documents/{document['id']}/changes/{competing_id}",
            "POST",
            {"decision": "reject"},
        )
        self.assertEqual(status, 200)
        status, result, _ = self.call("/api/documents")
        self.assertEqual(result["documents"][0]["pendingChangeCount"], 0)

        status, current_document, _ = self.call(public_path, authenticated=False)
        self.assertEqual(status, 200)
        status, _, _ = self.call(public_path, "PUT", {
            "title": "Stale request", "content": "<p>Stale content</p>",
            "updatedAt": document["updatedAt"], "reviewerName": "Teacher",
        }, authenticated=False)
        self.assertEqual(status, 409)

        current_updated_at = current_document["document"]["updatedAt"]
        status, result, _ = self.call(public_path, "PUT", {
            "title": "Rejected draft", "content": "<p>Do not use</p>",
            "updatedAt": current_updated_at, "reviewerName": "Teacher",
        }, authenticated=False)
        self.assertEqual(status, 201)
        rejected_id = result["changeRequest"]["id"]
        status, result, _ = self.call(
            f"/api/documents/{document['id']}/changes/{rejected_id}",
            "POST",
            {"decision": "reject"},
        )
        self.assertEqual(status, 200)
        status, result, _ = self.call(public_path, authenticated=False)
        self.assertEqual(result["document"]["title"], "Reviewed draft")
        self.assertNotIn("Do not use", result["document"]["content"])

        status, result, _ = self.call(public_path, authenticated=False)
        self.assertEqual(status, 200)
        status, result, _ = self.call(public_path, "PUT", {
            "title": "Second correction", "content": "<p>Another update</p>",
            "updatedAt": result["document"]["updatedAt"], "reviewerName": "Teacher",
        }, authenticated=False)
        self.assertEqual(status, 201)
        second_change_id = result["changeRequest"]["id"]
        status, result, _ = self.call(
            f"/api/documents/{document['id']}/changes/{second_change_id}",
            "POST",
            {"decision": "accept"},
        )
        self.assertEqual(status, 200)
        status, result, _ = self.call(public_path, authenticated=False)
        self.assertEqual(status, 200)
        self.assertEqual(result["document"]["title"], "Second correction")

        self.assertEqual(self.call(f"/api/documents/{document['id']}/share", "DELETE")[0], 200)
        self.assertEqual(self.call(public_path, authenticated=False)[0], 404)
        status, replacement, _ = self.call(
            f"/api/documents/{document['id']}/share", "POST", {"permission": "edit"}
        )
        self.assertEqual(status, 201)
        replacement_path = f"/api/shared-documents/{replacement['token']}"
        self.assertNotEqual(replacement['token'], token)
        self.assertEqual(self.call(public_path, authenticated=False)[0], 404)
        self.assertEqual(self.call(replacement_path, authenticated=False)[0], 200)

    def test_unknown_delete_route_is_404(self):
        self.assertEqual(self.call("/api/nothing/1", "DELETE")[0], 404)

    # ----- API key fallback -----
    def test_google_api_key_is_accepted_when_gemini_key_is_absent(self):
        with patch.dict(os.environ, {"GOOGLE_API_KEY": " abc ", "GEMINI_API_KEY": ""}):
            self.assertEqual(server.gemini_api_key(), "abc")
        with patch.dict(os.environ, {"GOOGLE_API_KEY": "old", "GEMINI_API_KEY": "new"}):
            self.assertEqual(server.gemini_api_key(), "new")
        with patch.dict(os.environ, {"GOOGLE_API_KEY": "", "GEMINI_API_KEY": ""}):
            self.assertEqual(server.gemini_api_key(), "")

    # ----- static hosting -----
    def test_missing_frontend_build_explains_what_to_do(self):
        status, body, _ = self.call("/", raw=True)
        self.assertEqual(status, 404)
        self.assertIn(b"npm run build", body)

    def test_built_frontend_is_served_with_spa_fallback_and_no_traversal(self):
        dist = server.FRONTEND_DIST
        (dist / "assets").mkdir(parents=True)
        (dist / "index.html").write_text("<html>app</html>", encoding="utf-8")
        (dist / "assets" / "app.js").write_text("console.log(1)", encoding="utf-8")
        (Path(self.temp_dir.name) / "secret.txt").write_text("top secret", encoding="utf-8")

        status, body, headers = self.call("/assets/app.js", raw=True)
        self.assertEqual(status, 200)
        self.assertIn("immutable", headers["Cache-Control"])
        self.assertEqual(body, b"console.log(1)")

        status, body, _ = self.call("/editor", raw=True)
        self.assertEqual((status, body), (200, b"<html>app</html>"))

        status, _, _ = self.call("/assets/missing.js")
        self.assertEqual(status, 404)

        status, body, _ = self.call("/..%2Fsecret.txt", raw=True)
        self.assertNotIn(b"top secret", body)
        status, body, _ = self.call("/%2e%2e/secret.txt", raw=True)
        self.assertNotIn(b"top secret", body)


if __name__ == "__main__":
    unittest.main()
