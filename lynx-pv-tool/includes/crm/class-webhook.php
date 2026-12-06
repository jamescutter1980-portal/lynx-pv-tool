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
    /**
     * https only, and only when WordPress accepts the address.
     *
     * @param mixed $url
     */
    public static function acceptable_url($url) {
        $url = trim((string) $url);
        if ($url === '') {
            return false;
        }
        if (function_exists('wp_http_validate_url')) {
            $checked = wp_http_validate_url($url);
            if (!is_string($checked) || $checked === '') {
                return false;
            }
            $url = $checked;
        }
        $parts = parse_url($url);
        if (!is_array($parts)) {
            return false;
        }
        if (strtolower((string) ($parts['scheme'] ?? '')) !== 'https') {
            return false;
        }
        if (!empty($parts['user']) || !empty($parts['pass'])) {
            return false;
        }
        return (string) ($parts['host'] ?? '') !== '';
    }

    /**
     * The timestamp is inside the JSON that is signed, and is also sent as a header.
     *
     * @param array<string, mixed> $lead
     */
    public static function body_with_timestamp($lead, $timestamp) {
        if (!is_array($lead)) {
            $lead = array();
        }
        $lead['timestamp'] = (int) $timestamp;
        if (function_exists('wp_json_encode')) {
            $json = wp_json_encode($lead);
        } else {
            $json = json_encode($lead);
        }
        return is_string($json) ? $json : '';
    }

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
        if ($url === '' || $secret === '' || !self::acceptable_url($url)) {
            return array('ok' => false, 'externalId' => null, 'error' => 'not_configured');
        }
        $timestamp = time();
        $body = self::body_with_timestamp($lead, $timestamp);
        $response = wp_remote_post(
            $url,
            array(
                'timeout' => 15,
                'sslverify' => true,
                'headers' => array(
                    'Content-Type' => 'application/json',
                    'X-Lynx-Pv-Tool-Timestamp' => (string) $timestamp,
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
