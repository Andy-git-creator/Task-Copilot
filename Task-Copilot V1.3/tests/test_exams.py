import tempfile
import unittest
from pathlib import Path

from backend.features import FeatureStore


class ExamTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / 'exams.db'
        self.store = FeatureStore(self.path)
        term = self.store.save_term({'name': 'Test term', 'start_date': '2026-11-02', 'weeks': 18})
        self.course = self.store.save_course({'term_id': term['id'], 'name': 'Test course', 'weekday': 1,
            'start_time': '08:00', 'end_time': '09:30', 'start_week': 1, 'end_week': 18, 'week_type': 'all'})
        self.payload = {'name': 'Final exam', 'start_at': '2026-12-12T09:00:00+08:00',
            'end_at': '2026-12-12T11:00:00+08:00', 'location': 'Room A'}

    def tearDown(self):
        self.temp.cleanup()

    def test_lifecycle_persists_and_course_deletion_cascades(self):
        exam = self.store.save_exam(self.course['id'], self.payload)
        earlier = self.store.save_exam(self.course['id'], {**self.payload, 'name': 'Midterm',
            'start_at': '2026-11-12T09:00:00+08:00', 'end_at': '2026-11-12T11:00:00+08:00'})
        rows = FeatureStore(self.path).list_exams()
        self.assertEqual([row['id'] for row in rows], [earlier['id'], exam['id']])
        self.assertEqual(rows[1]['course_name'], 'Test course')
        self.assertEqual(rows[1]['start_at'], '2026-12-12T01:00:00+00:00')
        self.assertEqual(len(self.store.list_exams(self.course['id'])), 2)
        self.store.save_exam(self.course['id'], {**self.payload, 'location': 'Room B'}, exam['id'])
        self.assertEqual(self.store.list_exams()[1]['location'], 'Room B')
        self.store.delete_exam(self.course['id'], earlier['id'])
        self.assertEqual(len(self.store.list_exams()), 1)
        self.assertEqual(self.store.list_tasks(), [], 'Exams do not create task or homework entries')
        self.store.delete_course(self.course['id'])
        self.assertEqual(self.store.list_exams(), [])

    def test_validation_and_course_ownership(self):
        exam = self.store.save_exam(self.course['id'], self.payload)
        for change in ({'end_at': self.payload['start_at']}, {'start_at': ''},
                       {'start_at': '2026-12-12T09:00:00'}, {'end_at': 'invalid'}):
            with self.assertRaises(ValueError):
                self.store.save_exam(self.course['id'], {**self.payload, **change})
        with self.assertRaises(LookupError):
            self.store.save_exam('missing', self.payload)
        with self.assertRaises(LookupError):
            self.store.delete_exam('missing', exam['id'])
        with self.assertRaises(LookupError):
            self.store.save_exam(self.course['id'], self.payload, 'missing')
        self.assertEqual(len(self.store.list_exams()), 1)

    def test_version_eight_upgrade_preserves_course_and_tasks(self):
        task = self.store.create_task({'title': 'Existing homework', 'kind': 'homework', 'course_id': self.course['id']})
        with self.store.connect() as db:
            db.execute('DROP TABLE course_exams')
            db.execute('DELETE FROM schema_migrations WHERE version=9')
        upgraded = FeatureStore(self.path)
        self.assertEqual(upgraded.list_tasks()[0]['id'], task['id'])
        self.assertEqual(upgraded.list_courses()[0]['id'], self.course['id'])
        self.assertEqual(upgraded.list_exams(), [])
        upgraded.save_exam(self.course['id'], self.payload)
        self.assertEqual(len(FeatureStore(self.path).list_exams()), 1)


if __name__ == '__main__':
    unittest.main()
