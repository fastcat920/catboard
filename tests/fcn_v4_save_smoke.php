<?php
// Run the admin save path with Laravel validation and an in-memory node.
namespace App\Http\Controllers\V1\Admin\Server {
    function response($body) { return $body; }
}
namespace {
    require __DIR__.'/../vendor/autoload.php';
    use Illuminate\Validation\Factory;
    use Illuminate\Translation\Translator;
    use Illuminate\Translation\ArrayLoader;
    use Illuminate\Http\Request;
    use App\Http\Controllers\V1\Admin\Server\V2nodeController;

    class FCNFormNode {
        public static $saved;
        public static function create($params) { self::$saved = $params; return true; }
        public static function find($id) { return new self(); }
        public function update($params) { self::$saved = $params; }
    }
    class_alias(FCNFormNode::class, 'App\Models\ServerV2node');
    $factory = new Factory(new Translator(new ArrayLoader(), 'en'));
    Request::macro('validate', function ($rules, $messages = []) use ($factory) {
        return $factory->make($this->all(), $rules, $messages)->validate();
    });
    $controller = new V2nodeController();
    $form = [
        'name' => 'FCN v4', 'group_id' => [1], 'protocol' => 'fcn-v4', 'host' => 'node.example',
        'port' => 443, 'server_port' => 8443, 'rate' => 1, 'tls' => 0, 'disable_sni' => 1,
        'zero_rtt_handshake' => 1, 'network' => 'ws', 'network_settings' => ['path' => '/old'],
        'tls_settings' => ['cert_mode' => 'http', 'tls_key' => 'stale'],
    ];
    foreach ([$form, ['id' => 4] + $form] as $payload) {
        FCNFormNode::$saved = null;
        $controller->save(Request::create('/', 'POST', $payload));
        $node = FCNFormNode::$saved;
        if ($node['protocol'] !== 'fcn-v4' || $node['tls'] !== 1 || $node['network_settings'] !== null
            || $node['disable_sni'] !== 0 || $node['tls_settings'] !== ['cert_mode' => 'http']) {
            throw new RuntimeException('Invalid saved v4 node');
        }
    }
    foreach (['remote', 'invalid'] as $mode) {
        $form['tls_settings'] = ['cert_mode' => $mode, 'tls_cert' => 'test', 'tls_key' => 'test'];
        try {
            $controller->save(Request::create('/', 'POST', $form));
            throw new RuntimeException('Invalid certificate mode accepted');
        } catch (Illuminate\Validation\ValidationException $error) {
            if (!isset($error->errors()['tls_settings.cert_mode'])) throw $error;
        }
    }
    echo "FCN v4 admin create, update and certificate rules passed\n";
}
