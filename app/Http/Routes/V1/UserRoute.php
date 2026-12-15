<?php
namespace App\Http\Routes\V1;

use Illuminate\Contracts\Routing\Registrar;

class UserRoute
{
    public function map(Registrar $router)
    {
        $router->group([
            'prefix' => 'user',
            'middleware' => 'user'
        ], function ($router) {
            $router->post('/avatar/upload', 'V1\\User\\AvatarController@upload');
            $router->post('/avatar/remove', 'V1\\User\\AvatarController@remove');
            // User
            $router->get ('/unbindTelegram', 'V1\\User\\UserController@unbindTelegram');
            $router->get ('/resetSecurity', 'V1\\User\\UserController@resetSecurity');
            $router->get ('/info', 'V1\\User\\UserController@info');
            $router->post('/newPeriod', 'V1\\User\\UserController@newPeriod');
            $router->post('/redeemgiftcard', 'V1\\User\\UserController@redeemgiftcard');
            $router->get ('/giftcard/redemptions', 'V1\\User\\UserController@giftcardRedemptions');
            $router->post('/changePassword', 'V1\\User\\UserController@changePassword');
            $router->post('/sendChangeEmailVerify', 'V1\\User\\UserController@sendChangeEmailVerify');
            $router->post('/changeEmail', 'V1\\User\\UserController@changeEmail');
            $router->post('/account/sendDeleteVerify', 'V1\\User\\UserController@sendDeleteAccountVerify');
            $router->post('/account/delete', 'V1\\User\\UserController@deleteAccount');
            $router->post('/update', 'V1\\User\\UserController@update');
            $router->get ('/getSubscribe', 'V1\\User\\UserController@getSubscribe');
            $router->get ('/getStat', 'V1\\User\\UserController@getStat');
            $router->get ('/checkLogin', 'V1\\User\\UserController@checkLogin');
            $router->post('/transfer', 'V1\\User\\UserController@transfer');
            $router->get ('/balance/records', 'V1\\User\\UserController@balanceRecords');
            $router->post('/getQuickLoginUrl', 'V1\\User\\UserController@getQuickLoginUrl');
            $router->get ('/getActiveSession', 'V1\\User\\UserController@getActiveSession');
            $router->post('/removeActiveSession', 'V1\\User\\UserController@removeActiveSession');
            $router->get('/panel/devices', 'V1\\User\\PanelDeviceController@index');
            $router->get('/panel/devices/overview', 'V1\\User\\PanelDeviceController@overview');
            $router->delete('/panel/devices/{device}', 'V1\\User\\PanelDeviceController@remove')->where('device', '[A-Za-z0-9_-]+');
            // Order
            $router->post('/order/save', 'V1\\User\\OrderController@save');
            $router->post('/order/preview', 'V1\\User\\OrderController@preview');
            $router->post('/order/checkout', 'V1\\User\\OrderController@checkout');
            $router->get ('/order/check', 'V1\\User\\OrderController@check');
            $router->get ('/order/detail', 'V1\\User\\OrderController@detail');
            $router->get ('/order/fetch', 'V1\\User\\OrderController@fetch');
            $router->get ('/order/getPaymentMethod', 'V1\\User\\OrderController@getPaymentMethod');
            $router->post('/order/cancel', 'V1\\User\\OrderController@cancel');
            // Plan
            $router->get ('/plan/fetch', 'V1\\User\\PlanController@fetch');
            // Invite
            $router->get ('/invite/save', 'V1\\User\\InviteController@save');
            $router->get ('/invite/fetch', 'V1\\User\\InviteController@fetch');
            $router->get ('/invite/details', 'V1\\User\\InviteController@details');
            $router->get ('/invite/program', 'V1\\User\\InviteController@program');
            $router->get ('/invite/ledger', 'V1\\User\\InviteController@ledger');
            $router->get ('/invite/users', 'V1\\User\\InviteController@users');
            // Notice
            $router->get ('/notice/fetch', 'V1\\User\\NoticeController@fetch');
            // Ticket
            $router->post('/ticket/reply', 'V1\\User\\TicketController@reply');
            $router->post('/ticket/close', 'V1\\User\\TicketController@close');
            $router->post('/ticket/save', 'V1\\User\\TicketController@save');
            $router->get ('/ticket/fetch', 'V1\\User\\TicketController@fetch');
            $router->post('/ticket/withdraw', 'V1\\User\\TicketController@withdraw');
            // Server
            $router->get ('/server/fetch', 'V1\\User\\ServerController@fetch');
            // Coupon
            $router->get ('/coupon/wallet', 'V1\\User\\CouponController@wallet');
            $router->get ('/coupon/available', 'V1\\User\\CouponController@available');
            // Telegram
            $router->get ('/telegram/getBotInfo', 'V1\\User\\TelegramController@getBotInfo');
            // Comm
            $router->get ('/comm/config', 'V1\\User\\CommController@config');
            $router->get ('/comm/downloads', 'V1\\User\\CommController@downloads');
            $router->get ('/comm/support', 'V1\\User\\CommController@support');
            $router->Post('/comm/getStripePublicKey', 'V1\\User\\CommController@getStripePublicKey');
            // Knowledge
            $router->get ('/knowledge/fetch', 'V1\\User\\KnowledgeController@fetch');
            $router->get ('/knowledge/getCategory', 'V1\\User\\KnowledgeController@getCategory');
            // Stat
            $router->get ('/stat/getTrafficLog', 'V1\\User\\StatController@getTrafficLog');
        });
    }
}
