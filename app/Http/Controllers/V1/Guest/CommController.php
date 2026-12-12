<?php

namespace App\Http\Controllers\V1\Guest;

use App\Http\Controllers\Controller;
use App\Support\ContentLocale;
use App\Services\ThemeService;
use App\Utils\Dict;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class CommController extends Controller
{
    public function config(Request $request)
    {
        return response([
            'data' => [
                'web_theme' => $this->webTheme(),
                'tos_url' => config('v2board.tos_url'),
                'is_email_verify' => (int)config('v2board.email_verify', 0) ? 1 : 0,
                'is_invite_force' => (int)config('v2board.invite_force', 0) ? 1 : 0,
                'email_whitelist_suffix' => (int)config('v2board.email_whitelist_enable', 0)
                    ? $this->getEmailSuffix()
                    : 0,
                'is_recaptcha' => (int)config('v2board.recaptcha_enable', 0) ? 1 : 0,
                'recaptcha_site_key' => config('v2board.recaptcha_site_key'),
                'app_name' => ContentLocale::value(config('v2board.app_name', 'V2Board'), config('v2board.app_name_en'), $request),
                'app_description' => ContentLocale::value(config('v2board.app_description'), config('v2board.app_description_en'), $request),
                'app_url' => config('v2board.app_url'),
                'logo' => config('v2board.logo'),
            ]
        ]);
    }

    private function webTheme(): array
    {
        $theme = new ThemeService('fastcat-web');
        $fields = ['primary_color', 'show_logo', 'default_language', 'default_theme', 'enable_landing_page',
            'show_download_card', 'customer_service_enabled', 'customer_service_embed_mode',
            'customer_service_guest_visible', 'support_url', 'support_app_key', 'custom_html'];
        return array_intersect_key($theme->resolvedConfig(), array_flip($fields));
    }

    private function getEmailSuffix()
    {
        $suffix = config('v2board.email_whitelist_suffix', Dict::EMAIL_WHITELIST_SUFFIX_DEFAULT);
        if (!is_array($suffix)) {
            return preg_split('/,/', $suffix);
        }
        return $suffix;
    }
}
