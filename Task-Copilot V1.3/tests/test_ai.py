import json
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

from backend.ai import AIService, endpoint, protect_secret
from backend.features import FeatureStore
from backend.server import AppServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError


class FakeProvider(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        self.server.received.append((self.path, json.loads(self.rfile.read(int(self.headers['Content-Length'])))))
        self.send_response(self.server.status)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps({'choices': [{'message': {'content': self.server.reply}}]}).encode())


class AITests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.store = FeatureStore(Path(self.temp.name) / 'test.db')
        self.ai = AIService(self.store)
        self.provider = ThreadingHTTPServer(('127.0.0.1', 0), FakeProvider)
        self.provider.received = []
        self.provider.reply = 'OK'
        self.provider.status = 200
        self.thread = threading.Thread(target=self.provider.serve_forever, daemon=True)
        self.thread.start()
        self.base = f'http://127.0.0.1:{self.provider.server_port}/v1'
        self.ai.save_config({'base_url': self.base, 'model': 'test-model', 'enabled': True})

    def tearDown(self):
        self.provider.shutdown()
        self.provider.server_close()
        self.thread.join(2)
        self.temp.cleanup()

    def create_preview(self, items):
        self.provider.reply = json.dumps({'items': items})
        return self.ai.preview({'prompt': 'A sample request', 'include_courses': False})

    def test_endpoint_and_key_protection(self):
        self.assertEqual(endpoint('https://example.com/v1')[0], 'https://example.com/v1/chat/completions')
        self.assertEqual(endpoint('https://example.com/v1/chat/completions')[0], 'https://example.com/v1/chat/completions')
        for address in ['http://example.com/v1', 'https://key@example.com/v1', 'https://example.com/v1?key=secret']:
            with self.assertRaises(ValueError):
                endpoint(address)
        encrypted = protect_secret('synthetic-test-key')
        self.assertNotIn('synthetic-test-key', encrypted)
        self.assertEqual(protect_secret(encrypted, True), 'synthetic-test-key')
        self.ai.save_config({'api_key': 'synthetic-test-key'})
        self.assertTrue(self.ai.config()['has_key'])
        self.assertNotIn('synthetic-test-key', json.dumps(self.ai.config()))
        self.assertNotIn('_ai_key', self.store.settings())
        self.assertEqual(AIService(FeatureStore(self.store.path)).config()['enabled'], True)
        self.ai.save_config({'base_url': self.base + '/other'})
        self.assertFalse(self.ai.config()['has_key'], 'key does not follow changed destination')

    def test_connection_and_disabled_mode(self):
        self.assertTrue(self.ai.test()['ok'])
        self.assertEqual(self.provider.received[-1][0], '/v1/chat/completions')
        self.ai.save_config({'enabled': False})
        count = len(self.provider.received)
        with self.assertRaises(ValueError):
            self.ai.preview({'prompt': 'Do not send'})
        self.assertEqual(len(self.provider.received), count)

    def test_no_business_write_before_confirm_and_idempotent_save(self):
        draft = self.create_preview([{'title': 'New task', 'due_at': '2026-10-28T22:00:00+08:00'}, {'title': 'Assignment', 'kind': 'homework'}])
        self.assertEqual(self.store.list_tasks(), [])
        edited = [dict(draft['items'][0], title='Edited title')]
        payload = {'draft_id': draft['draft_id'], 'items': edited}
        result = self.ai.apply(payload)
        self.assertEqual(result['count'], 1)
        self.assertEqual(self.store.list_tasks()[0]['title'], 'Edited title')
        self.assertEqual(self.ai.apply(payload), result)
        self.assertEqual(len(self.store.list_tasks()), 1)

    def test_validation_rolls_back_and_mode_off_prevents_confirm(self):
        draft = self.create_preview([{'title': 'Valid'}])
        with self.assertRaises(ValueError):
            self.ai.apply({'draft_id': draft['draft_id'], 'items': [{'title': 'Good'}, {'title': 'Bad', 'course_id': 'missing'}]})
        self.assertEqual(self.store.list_tasks(), [])
        self.ai.save_config({'enabled': False})
        with self.assertRaises(ValueError):
            self.ai.apply({'draft_id': draft['draft_id'], 'items': draft['items']})

    def test_course_context_opt_in_and_homework_destination(self):
        term = self.store.save_term({'name': 'Synthetic term', 'start_date': '2026-10-05', 'weeks': 18})
        course = self.store.save_course({'term_id': term['id'], 'name': 'Synthetic course', 'weekday': 1,
            'start_time': '08:00', 'end_time': '09:30', 'start_week': 1, 'end_week': 18, 'week_type': 'all'})
        self.store.life_records('diary', payload={'date': '2026-10-24', 'title': 'Private diary', 'content': 'Never send this'})
        self.create_preview([{'title': 'Example'}])
        context = json.loads(self.provider.received[-1][1]['messages'][1]['content'])
        self.assertNotIn('courses', context)
        self.provider.reply = json.dumps({'items': [{'title': 'Homework', 'kind': 'homework', 'course_id': course['id']}]})
        draft = self.ai.preview({'prompt': 'Add homework', 'include_courses': True})
        sent = json.dumps(self.provider.received[-1][1])
        self.assertIn('Synthetic course', sent)
        self.assertNotIn('Private diary', sent)
        context = json.loads(self.provider.received[-1][1]['messages'][1]['content'])
        self.assertEqual(set(context['courses'][0]), {'id', 'name'})
        result = self.ai.apply({'draft_id': draft['draft_id'], 'items': draft['items']})
        self.assertTrue(result['has_homework'])
        self.assertEqual(self.store.list_tasks()[0]['course_id'], course['id'])

    def test_removed_split_mode_is_rejected(self):
        with self.assertRaises(ValueError):
            self.ai.preview({'mode': 'split', 'prompt': 'Split old task'})
        self.assertEqual(self.store.list_tasks(), [])

    def test_upstream_error_and_bad_json_do_not_write(self):
        self.provider.status = 401
        with self.assertRaisesRegex(ValueError, 'API'):
            self.ai.test()
        self.provider.status = 200
        self.provider.reply = 'not json'
        with self.assertRaises(ValueError):
            self.ai.preview({'prompt': 'Sample'})
        self.assertEqual(self.store.list_tasks(), [])

    def test_notice_compaction_cache_budget_and_confirm(self):
        self.provider.reply = json.dumps({'items': [{'title': 'Submit worksheet', 'kind': 'homework', 'due_at': '2026-10-28T22:00:00+08:00'}]})
        payload = {'mode': 'notice', 'prompt': 'Submit worksheet\n\nSubmit worksheet\nBy Wednesday 22:00'}
        draft = self.ai.preview(payload)
        self.assertEqual(self.store.list_tasks(), [])
        sent = self.provider.received[-1][1]
        self.assertEqual(sent['max_tokens'], 1536)
        context = json.loads(sent['messages'][1]['content'])
        self.assertEqual(context['request'].count('Submit worksheet'), 1)
        count = len(self.provider.received)
        self.ai.preview(payload)
        self.assertEqual(len(self.provider.received), count, 'unchanged short-term request uses cache')
        self.ai.apply({'draft_id': draft['draft_id'], 'items': draft['items']})
        self.assertEqual(self.store.list_tasks()[0]['kind'], 'homework')
        self.ai.save_config({'max_output_tokens': 2048})
        self.ai.preview(payload)
        self.assertEqual(self.provider.received[-1][1]['max_tokens'], 2048)

    def test_provider_specific_limits_and_truncation(self):
        from contextlib import nullcontext
        class Response:
            def read(self, size):
                return json.dumps({'choices':[{'finish_reason':'length','message':{'content':'partial'}}]}).encode()
        with patch('backend.ai.build_opener') as opener:
            opener.return_value.open.return_value = nullcontext(Response())
            with self.assertRaisesRegex(ValueError, '上限'):
                self.ai.test()
        self.ai.save_config({'base_url':'https://api.deepseek.com','api_key':'synthetic-key','max_output_tokens':1024})
        with patch.object(self.ai, '_send', return_value='OK') as send:
            self.ai.test()
            body=json.loads(send.call_args.args[1])
            self.assertEqual(body['thinking'], {'type':'disabled'})
            self.assertEqual(body['max_tokens'], 256)

    def test_http_auth_and_end_to_end(self):
        server = AppServer(('127.0.0.1', 0), self.store, 'test-token', Path(self.temp.name))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        def call(path, payload=None, token='test-token'):
            req = Request(f'http://127.0.0.1:{server.server_port}/api/ai/{path}',
                None if payload is None else json.dumps(payload).encode(), {'X-Task-Token': token, 'Content-Type': 'application/json'})
            with urlopen(req, timeout=5) as response:
                return json.load(response)
        try:
            with self.assertRaises(HTTPError) as error:
                call('config', token='')
            self.assertEqual(error.exception.code, 403)
            self.assertNotIn('api_key', call('config'))
            self.provider.reply = json.dumps({'items': [{'title': 'HTTP task'}]})
            draft = call('preview', {'prompt': 'Create sample'})
            self.assertEqual(self.store.list_tasks(), [])
            result = call('apply', {'draft_id': draft['draft_id'], 'items': draft['items']})
            self.assertEqual(result['count'], 1)
        finally:
            server.shutdown(); server.server_close(); thread.join(2)


if __name__ == '__main__':
    unittest.main()
