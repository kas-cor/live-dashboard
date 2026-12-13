import unittest
from unittest.mock import patch

import backend


class ServerMonitoringTests(unittest.TestCase):
    def test_toggle_with_warm_cache_and_another_server(self):
        servers = {key: dict(host=key, name=key, port=22, user='test')
                   for key in ('otdelka-store', 'asterisk')}
        configs = {}
        with patch.object(backend, 'SERVERS_CONFIG', servers), \
                patch.object(backend, 'SERVER_CACHE', {'data': None, 'ts': 0}), \
                patch.object(backend, 'get_widget_config_dict', side_effect=lambda k: configs.get(k, {})), \
                patch.object(backend, 'ssh_collect', return_value=None) as ssh, \
                patch.object(backend, 'alert_service') as alerts, \
                patch.object(backend, '_fire_webhook') as webhook:
            alerts._increment_consecutive.return_value = (True, 3)
            self.assertTrue(backend.get_server_status()['otdelka-store']['alerts'])
            configs['otdelka'] = {'alertOfflineEnabled': False, 'alertCpuEnabled': True}
            ssh.reset_mock()
            webhook.reset_mock()
            result = backend.get_server_status()
            self.assertEqual(result['otdelka-store']['alerts'], [])
            self.assertIsNone(result['otdelka-store']['online'])
            self.assertTrue(result['asterisk']['alerts'])
            self.assertNotIn('otdelka-store', [c.args[0] for c in ssh.call_args_list])
            alerts.reset_streak.assert_any_call('otdelka-store|Offline')
            configs['asterisk'] = {'alertOfflineEnabled': False}
            ssh.reset_mock()
            webhook.reset_mock()
            backend.get_server_status()
            ssh.assert_not_called()
            webhook.assert_not_called()
            configs['otdelka']['alertOfflineEnabled'] = True
            self.assertTrue(backend.get_server_status()['otdelka-store']['alerts'])
            ssh.assert_called_once_with('otdelka-store', 22, 'test')
