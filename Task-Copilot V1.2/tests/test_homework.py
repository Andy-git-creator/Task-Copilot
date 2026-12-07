import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from agent import Agent
from backend.features import FeatureStore


class HomeworkTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / 'homework.db'
        self.store = FeatureStore(self.path)

    def tearDown(self):
        self.temp.cleanup()

    def test_coursework_lifecycle_and_deleted_course(self):
        term = self.store.save_term({'name': 'Test term', 'start_date': '2026-10-05', 'weeks': 18})
        course = self.store.save_course({'term_id': term['id'], 'name': 'Test course', 'weekday': 1,
            'start_time': '08:00', 'end_time': '09:30', 'start_week': 1, 'end_week': 18, 'week_type': 'all'})
        homework = self.store.create_task({'title': 'Assignment', 'kind': 'homework',
            'course_id': course['id'], 'due_at': '2026-10-16T22:00:00+08:00'})
        self.store.update_task(homework['id'], {'title': 'Edited assignment', 'status': 'done'})
        listed = FeatureStore(self.path).list_tasks()[0]
        self.assertEqual(listed['course_name'], 'Test course')
        self.assertEqual(listed['status'], 'done')
        self.assertIsNotNone(listed['completed_at'])
        self.store.update_task(homework['id'], {'status': 'todo'})
        self.store.delete_course(course['id'])
        listed = self.store.list_tasks()[0]
        self.assertEqual(listed['title'], 'Edited assignment')
        self.assertEqual(listed['kind'], 'homework')
        self.assertIsNone(listed['course_id'])
        self.assertEqual(listed['due_at'], '2026-10-16T14:00:00+00:00')
        self.store.delete_task(homework['id'])
        self.assertEqual(self.store.list_tasks(), [])

    def test_version_seven_upgrade_preserves_existing_homework(self):
        existing = self.store.create_task({'title': 'Existing assignment', 'kind': 'homework'})
        self.store.create_subtask(existing['id'], {'title': 'Existing subtask'})
        with self.store.connect() as db:
            db.execute('DROP INDEX idx_tasks_course')
            db.execute('ALTER TABLE tasks DROP COLUMN course_id')
            db.execute('DELETE FROM schema_migrations WHERE version=8')
        upgraded = FeatureStore(self.path)
        listed = upgraded.list_tasks()[0]
        self.assertEqual(listed['id'], existing['id'])
        self.assertEqual(listed['kind'], 'homework')
        self.assertEqual(listed['subtask_total'], 1)
        self.assertIsNone(listed['course_id'])

    def test_rejects_missing_course(self):
        with self.assertRaises(ValueError):
            self.store.create_task({'title': 'Bad course', 'kind': 'homework', 'course_id': 'missing'})
        existing = self.store.create_task({'title': 'Assignment', 'kind': 'homework'})
        with self.assertRaises(ValueError):
            self.store.update_task(existing['id'], {'course_id': 'missing'})

    def test_homework_reminder_continues_and_stops_when_completed(self):
        now = datetime.now(timezone.utc).replace(microsecond=0)
        self.store.update_settings({'task_reminder_minutes': [60], 'movement_enabled': False})
        homework = self.store.create_task({'title': 'Reminder assignment', 'kind': 'homework',
            'due_at': (now + timedelta(minutes=60)).isoformat()})
        agent = Agent(Path(self.temp.name))
        agent.store = self.store
        sent = []
        agent.scan_reminders(now, lambda title, message: sent.append((title, message)))
        self.assertEqual(sent, [('课程作业即将截止', 'Reminder assignment')])
        self.store.update_task(homework['id'], {'status': 'done',
            'due_at': (now + timedelta(hours=2)).isoformat()})
        agent.scan_reminders(now + timedelta(hours=1), lambda title, message: sent.append((title, message)))
        self.assertEqual(len(sent), 1)


if __name__ == '__main__':
    unittest.main()
