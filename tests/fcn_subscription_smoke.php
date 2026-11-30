<?php
// Dependency-free contract test; does not claim to replace Laravel HTTP/DB tests.
function config($key, $default = null) { return $default; }
require __DIR__ . '/../app/Services/FastCatAutoGrants.php';
require __DIR__ . '/../app/Protocols/ClashMeta.php';
require __DIR__ . '/../app/Protocols/FastCatV1.php';
class FCNProbe extends \App\Protocols\FastCatV1 {
    public function proxy(array $server) { return $this->buildCustomProxy($server); }
}
function check($value, $message) { if (!$value) throw new RuntimeException($message); }
$user = ['id'=>42, 'uuid'=>'1ed909de-848b-41e7-943f-0f2d49b35f3a', 'u'=>0, 'd'=>0, 'transfer_enable'=>100000];
$nodes = [];
foreach ([1,2] as $v) $nodes[] = ['id'=>$v,'type'=>'v2node','protocol'=>'fcn-v'.$v,'name'=>'FCN v'.$v,'host'=>'node.example','port'=>443,'tls_settings'=>['server_name'=>'cert.example']];
foreach ([false,true] as $capable) {
    $app = new FCNProbe($user, $nodes, false, null, false, false, $capable);
    $property = new ReflectionProperty(\App\Protocols\ClashMeta::class, 'servers');
    if (PHP_VERSION_ID < 80100) $property->setAccessible(true);
    $visible = $property->getValue($app);
    check(count($visible) === 2, 'FCN visibility must not depend on client capability');
    foreach ($visible as $i=>$node) {
        $proxy = $app->proxy($node);
        check($proxy['type'] === 'fcn' && $proxy['version'] === $i+1, 'wrong profile');
        check($proxy['uuid'] === $user['uuid'] && $proxy['sni'] === 'cert.example', 'wrong account or certificate name');
        check($proxy['udp'] === true && !isset($proxy['token']), 'unexpected device grant');
    }
}
$app = new FCNProbe($user, [], false, null, false, false, true);
$nodes[0]['tls_settings']['server_name']='';
check($app->proxy($nodes[0])['sni']==='node.example','empty SNI must fall back to server hostname');
echo "FCN v1/v2 account subscription without capability filtering passed\n";

$nodes[0]['tls_settings']['fcn_trust_mode'] = 'spki';
$nodes[0]['tls_settings']['fcn_spki_sha256'] = 'sha256/' . base64_encode(str_repeat("\x01", 32));
foreach ([false,true] as $pinCapable) {
    $app = new FCNProbe($user, $nodes, false, null, false, false, true, $pinCapable);
    $visible = $property->getValue($app);
    check(count($visible) === 2, 'pinned FCN visibility must not depend on client capability');
    {
        $proxy = $app->proxy($nodes[0]);
        check($proxy['tls-trust'] === 'spki' && count($proxy['server-public-key-pins']) === 1, 'missing explicit pin policy');
        check(!isset($proxy['skip-cert-verify']), 'insecure flag leaked into pinned subscription');
    }
}
echo "FCN pinned subscription is visible to both capability versions\n";

$preserved = \App\Services\FastCatAutoGrants::apply([$nodes[0]], 42, '/unused-legacy-grants');
check(($preserved[0]['protocol'] ?? '') === 'fcn-v1' && !isset($preserved[0]['_fastcat_auto_proxy']), 'legacy grant changed FCN identity');
echo "FCN legacy override isolation passed\n";

$nodes[] = ['id'=>3,'type'=>'v2node','protocol'=>'fcn-v3','name'=>'FCN v3','host'=>'v3.example','port'=>443,'tls_settings'=>['server_name'=>'v3-cert.example']];
foreach ([false,true] as $v3Capable) {
    $app = new FCNProbe($user, $nodes, true, null, false, false, true, true, $v3Capable);
    $visible = $property->getValue($app);
    check(count($visible) === ($v3Capable ? 3 : 2), 'v3 visibility must follow the advertised codec');
    if (!$v3Capable) continue;
    $proxy = $app->proxy($visible[2]);
    check($proxy === [
        'name' => 'FCN v3', 'type' => 'fcn-v3', 'server' => 'v3.example', 'port' => 443,
        'uuid' => $user['uuid'], 'sni' => 'v3-cert.example', 'udp' => true,
    ], 'v3 subscription differs from client parser contract');
}
echo "FCN v3 capability and subscription contract passed\n";
