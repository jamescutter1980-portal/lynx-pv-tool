<?php
/**
 * Optional HMAC-SHA256 webhook. This is a Lynx endpoint, not an NZC Solar transmission.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Webhook implements Lynx_Pv_Tool_Crm_Adapter {
    public static function signature($body, $secret) {
        return 'sha256=' . hash_hmac('sha256', (string) $body, (string) $secret);
    }

    /**
     * @param array<string, mixed> $lead
     * @return array{ok: bool, externalId: string|null, error?: string}
     */
    public function send($lead) {
        return self::dispatch($lead);
    }

    /**
     * @param array<string, mixed> $lead
     * @return array{ok: bool, externalId: string|null, error?: string}
     */
    public static function dispatch($lead) {
        $settings = Lynx_Pv_Tool_Options::get();
        $url = (string) ($settings['webhook_url'] ?? '');
        $secret = (string) get_option('lynx_pv_tool_webhook_secret', '');
        if ($url === '' || $secret === '') {
            return array('ok' => false, 'externalId' => null, 'error' => 'not_configured');
        }
        $body = (string) wp_json_encode($lead);
        $response = wp_remote_post(
            $url,
            array(
                'timeout' => 15,
                'sslverify' => true,
                'headers' => array(
                    'Content-Type' => 'application/json',
                    'X-Lynx-Pv-Tool-Signature' => self::signature($body, $secret),
                ),
                'body' => $body,
            )
        );
        if (is_wp_error($response)) {
            return array('ok' => false, 'externalId' => null, 'error' => 'request');
        }
        $code = (int) wp_remote_retrieve_response_code($response);
        if ($code < 200 || $code >= 300) {
            return array('ok' => false, 'externalId' => null, 'error' => 'status');
        }
        return array('ok' => true, 'externalId' => null);
    }
}
