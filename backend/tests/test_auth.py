import json
import sys
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


class AuthApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_db_path = server.DB_PATH
        server.DB_PATH = Path(self.temp_dir.name) / "auth-test.db"
        server.initialize_database()
        self.http_server = ThreadingHTTPServer(("127.0.0.1", 0), server.ResearchMateHandler)
        self.thread = threading.Thread(target=self.http_server.serve_forever, daemon=True)
        self.thread.start()
        self.base_url = f"http://127.0.0.1:{self.http_server.server_port}"

    def tearDown(self) -> None:
        self.http_server.shutdown()
        self.http_server.server_close()
        self.thread.join(timeout=5)
        server.DB_PATH = self.original_db_path
        self.temp_dir.cleanup()

    def request_json(self, path, method="GET", payload=None, cookie=None):
        body = None if payload is None else json.dumps(payload).encode("utf-8")
        headers = {"Content-Type": "application/json"}
        if cookie:
            headers["Cookie"] = cookie
        request = Request(f"{self.base_url}{path}", data=body, method=method, headers=headers)
        try:
            with urlopen(request, timeout=15) as response:
                return response.status, json.loads(response.read()), response.headers
        except HTTPError as error:
            return error.code, json.loads(error.read()), error.headers

    def register(self, email="student@example.com", password="correct-horse-battery"):
        status, result, headers = self.request_json(
            "/api/auth/register",
            "POST",
            {"email": email, "password": password},
        )
        cookie = headers.get("Set-Cookie", "").split(";", 1)[0]
        return status, result, headers, cookie

    def test_registration_validates_email_password_and_existing_accounts(self) -> None:
        self.assertEqual(
            self.request_json(
                "/api/auth/register",
                "POST",
                {"email": "not-an-email", "password": "correct-horse-battery"},
            )[0],
            400,
        )
        self.assertEqual(
            self.request_json(
                "/api/auth/register",
                "POST",
                {"email": "student@example.com", "password": "too-short"},
            )[0],
            400,
        )

        status, result, headers, cookie = self.register()
        self.assertEqual(status, 201)
        self.assertEqual(result, {"user": {"email": "student@example.com"}})
        self.assertNotIn("password", result)
        self.assertIn("HttpOnly", headers["Set-Cookie"])
        self.assertIn("SameSite=Lax", headers["Set-Cookie"])
        self.assertTrue(cookie)
        self.assertEqual(
            self.request_json(
                "/api/auth/register",
                "POST",
                {"email": "STUDENT@example.com", "password": "another-correct-password"},
            )[0],
            409,
        )
        self.assertEqual(
            self.request_json("/api/auth/me", cookie=cookie)[1],
            {"user": {"email": "student@example.com"}},
        )

    def test_login_logout_and_protected_workspace_endpoints(self) -> None:
        self.assertEqual(self.request_json("/api/projects")[0], 401)
        self.assertEqual(self.request_json("/api/health")[0], 200)

        self.register()
        status, result, headers = self.request_json(
            "/api/auth/login",
            "POST",
            {"email": "STUDENT@example.com", "password": "incorrect-password"},
        )
        self.assertEqual((status, result), (401, {"error": "Email or password is incorrect."}))
        status, result, headers = self.request_json(
            "/api/auth/login",
            "POST",
            {"email": "STUDENT@example.com", "password": "correct-horse-battery"},
        )
        self.assertEqual(status, 200)
        self.assertEqual(result, {"user": {"email": "student@example.com"}})
        cookie = headers["Set-Cookie"].split(";", 1)[0]

        status, _, headers = self.request_json("/api/auth/logout", "POST", {}, cookie)
        self.assertEqual(status, 200)
        self.assertIn("Max-Age=0", headers["Set-Cookie"])
        self.assertEqual(self.request_json("/api/projects", cookie=cookie)[0], 401)

    def test_account_workspaces_are_isolated_and_legacy_data_is_claimed_once(self) -> None:
        now = server.utc_now()
        with server.database() as connection:
            connection.execute(
                """
                INSERT INTO projects
                    (title, research_area, description, status, progress, due_date, created_at, updated_at)
                VALUES ('Existing workspace', '', '', 'active', 0, NULL, ?, ?)
                """,
                (now, now),
            )

        status, _, _, first_cookie = self.register("first@example.com")
        self.assertEqual(status, 201)
        status, first_projects, _ = self.request_json("/api/projects", cookie=first_cookie)
        self.assertEqual(status, 200)
        self.assertEqual([item["title"] for item in first_projects["projects"]], ["Existing workspace"])

        status, _, _, second_cookie = self.register("second@example.com")
        self.assertEqual(status, 201)
        status, second_projects, _ = self.request_json("/api/projects", cookie=second_cookie)
        self.assertEqual((status, second_projects["projects"]), (200, []))

        status, created, _ = self.request_json(
            "/api/projects",
            "POST",
            {"title": "Private workspace"},
            second_cookie,
        )
        self.assertEqual(status, 201)
        self.assertEqual(created["project"]["title"], "Private workspace")
        status, first_projects, _ = self.request_json("/api/projects", cookie=first_cookie)
        self.assertEqual(status, 200)
        self.assertEqual([item["title"] for item in first_projects["projects"]], ["Existing workspace"])


if __name__ == "__main__":
    unittest.main()
