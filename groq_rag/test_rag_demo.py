import unittest
from unittest.mock import Mock
from types import SimpleNamespace

from rag_demo import answer_question


class EmptyRetrievalTests(unittest.TestCase):
    def test_empty_retrieval_returns_not_found_without_calling_model(self):
        create = Mock()
        client = SimpleNamespace(chat=SimpleNamespace(
            completions=SimpleNamespace(create=create)
        ))

        answer, model = answer_question(client, "What is the tuition fee?", [])

        self.assertEqual(answer, "I could not find this in the documents.")
        self.assertIsNone(model)
        create.assert_not_called()


if __name__ == "__main__":
    unittest.main()
