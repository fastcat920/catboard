<?php

return [
    'staff_api_enabled' => env('FCBOARD_STAFF_API_ENABLED', false),
    'device_grant_key' => env('FASTCAT_DEVICE_GRANT_KEY', ''),
    'auto_grants_dir' => env('FASTCAT_AUTO_GRANTS_DIR', ''),
    'fcn_v4_native_bootstrap_url' => env('FASTCAT_FCN_V4_NATIVE_BOOTSTRAP_URL', ''),
    'fcn_v3_native_bootstrap_url' => env('FASTCAT_FCN_V3_NATIVE_BOOTSTRAP_URL', ''),
    'subscription' => [
        'enabled' => env('FASTCAT_SUBSCRIPTION_ENABLED', false),
        'flag' => env('FASTCAT_SUBSCRIPTION_FLAG', 'fastcat-v1'),
        'active_kid' => env('FASTCAT_ACTIVE_KID', ''),
        'current' => [
            'kid' => env('FASTCAT_KEY_CURRENT_ID', ''),
            'key' => env('FASTCAT_KEY_CURRENT', ''),
        ],
        'next' => [
            'kid' => env('FASTCAT_KEY_NEXT_ID', ''),
            'key' => env('FASTCAT_KEY_NEXT', ''),
        ],
    ],
];
