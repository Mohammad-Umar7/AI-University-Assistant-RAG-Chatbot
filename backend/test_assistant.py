"""Exercise real local embeddings and Qdrant. No cloud credentials are used."""
import os
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient
from groq import GroqError
import main
from rag_pipeline import RAGPipeline, chunk_text


class AssistantTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with patch.dict(os.environ, {
            "GROQ_API_KEY": "", "QDRANT_URL": "", "QDRANT_API_KEY": "",
            "RAG_SCORE_THRESHOLD": "0.55", "RAG_RETRIEVAL_LIMIT": "3",
        }):
            cls.pipeline = RAGPipeline()
        cls.client = TestClient(main.app)
        cls.state = patch.multiple(main, rag=cls.pipeline, is_ready=True, load_error=None)
        cls.state.start()

    @classmethod
    def tearDownClass(cls):
        cls.state.stop()
        cls.client.close()
        cls.pipeline.qdrant.close()

    def ask(self, message):
        response = self.client.post("/chat", json={"message": message})
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_short_content_is_retained_without_empty_headings(self):
        self.assertEqual(chunk_text("== SECTION: A ==\n\nShort."), [("A", "A\nShort.")])

    def test_health_and_validation(self):
        self.assertEqual(self.client.get("/health").json(), {"status": "ready", "mode": "retrieval"})
        for payload in [{"message": " "}, {"message": "hi", "history": [{"role": "system", "content": "x"}]}]:
            self.assertEqual(self.client.post("/chat", json=payload).status_code, 422)

    def test_actual_local_retrieval(self):
        for question, phrase in [
            ("Where is the Abu Dhabi campus?", "Mohammed Bin Zayed"),
            ("How do I register for courses?", "Register for Classes"),
            ("Which undergraduate programs does the College of Engineering offer?", "BSc in Software Engineering"),
            ("What postgraduate programs does the College of Engineering offer?", "MSc in Software Systems Engineering"),
            ("What can I use Moodle for?", "Moodle LMS"),
            ("Is there a gym on campus?", "two separate gyms"),
        ]:
            with self.subTest(question=question):
                result = self.ask(question)
                self.assertEqual(result["mode"], "retrieval")
                self.assertIn(phrase, result["answer"])
                self.assertEqual(len(result["sources"]), 1)

    def test_unrelated_and_stale_dates(self):
        self.assertFalse(self.ask("What is the capital of France?")["sources"])
        self.assertIn("only covers", self.ask("When does the next semester start?")["answer"])

    def test_generation_contract_and_fallback(self):
        fake = Mock()
        create = fake.chat.completions.create
        text = "Fees vary based on the program."
        create.return_value = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=text))])
        with patch.object(self.pipeline, "groq", fake):
            result = self.ask("What are the tuition fees?")
            self.assertEqual(result["answer"], text)
            self.assertEqual(result["mode"], "rag")
            self.assertIn("Tuition Fees", create.call_args.kwargs["messages"][0]["content"])
            create.side_effect = GroqError("simulated provider outage")
            result = self.ask("How do I register for courses?")
            self.assertEqual(result["mode"], "retrieval")
            self.assertIn("Register for Classes", result["answer"])
