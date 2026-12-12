"""Tests for the endpoints and behaviours added in the React rebuild."""
import json
import os
import sys
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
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

    def call(self, path, method="GET", payload=None, raw=False, authenticated=True):
        body = None if payload is None else json.dumps(payload).encode("utf-8")
        headers = {"Content-Type": "application/json"}
        if authenticated and self.auth_cookie:
            headers["Cookie"] = self.auth_cookie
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
