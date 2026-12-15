<?php
namespace App\Http\Controllers\V1\User;

use App\Http\Controllers\Controller;
use App\Models\User;
use GuzzleHttp\Client;
use GuzzleHttp\Exception\TransferException;
use Illuminate\Http\Request;

class PanelDeviceController extends Controller
{
    public function index(Request $request)
    {
        $data = $this->gateway($request);
        return response(['data' => array_values(array_filter($data['devices'], function ($item) {
            return $item['status'] === 'active';
        }))]);
    }

    public function overview(Request $request)
    {
        $data = $this->gateway($request);
        $user = $data['user'] ?? [];
        $fields = array_flip(['id', 'device_name', 'platform', 'os_version', 'app_version',
            'last_ip_region', 'revoked_by', 'last_seen_at', 'is_online', 'status', 'revoked_at']);
        return response(['data' => [
            'active_count' => $user['active_device_count'] ?? 0,
            'limit_known' => array_key_exists('effective_device_limit', $user),
            'device_limit' => $user['effective_device_limit'] ?? null,
            'devices' => array_map(function ($device) use ($fields) {
                return array_intersect_key($device, $fields);
            }, $data['devices']),
        ]]);
    }

    public function remove(Request $request, string $device)
    {
        $this->gateway($request, $device);
        return response(['data' => true]);
    }

    private function gateway(Request $request, ?string $device = null)
    {
        $url = config('services.device_gateway.url');
        $token = config('services.device_gateway.token');
        abort_unless($url && $token, 503);
        $uuid = User::where('id', $request->user['id'])->value('uuid');
        abort_unless($uuid, 404);
        $endpoint = rtrim($url, '/') . '/api/v1/admin/users/' . rawurlencode($uuid) . '/devices';
        $client = new Client(['timeout' => 8, 'connect_timeout' => 3, 'http_errors' => false,
            'allow_redirects' => false, 'headers' => ['X-Admin-Token' => $token]]);
        try {
            $response = $device === null ? $client->get($endpoint) : $client->delete($endpoint . '/' . rawurlencode($device));
        } catch (TransferException $e) {
            abort(502);
        }
        $body = json_decode((string)$response->getBody(), true);
        if ($response->getStatusCode() === 404 && $device === null && ($body['code'] ?? '') === 'USER_NOT_FOUND') {
            return ['devices' => []];
        }
        abort_unless($response->getStatusCode() === 200 && ($body['success'] ?? false), 502);
        if ($device !== null) return;
        abort_unless(is_array($body['data']['devices'] ?? null), 502);
        return $body['data'];
    }
}
