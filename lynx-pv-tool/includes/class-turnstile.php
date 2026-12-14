<?php
/**
 * Cloudflare Turnstile. The secret stays in an option and is never sent to the browser.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Turnstile {
    const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

    public static function required($site_key, $secret) {
        return trim((string) $site_key) !== '' && trim((string) $secret) !== '';
    }

    /**
     * @param mixed $decoded
     */
    public static function accepted($decoded) {
        return is_array($decoded) && !empty($decoded['success']);
    }

    /**
     * @return array{ok: bool}
     */
    public static function verify($secret, $token, $remote_ip = '') {
        $token = trim((string) $token);
        $secret = trim((string) $secret);
        if ($secret === '' || $token === '') {
            return array('ok' => false);
        }
        $body = array(
            'secret' => $secret,
            'response' => $token,
        );
        if ($remote_ip !== '') {
            $body['remoteip'] = $remote_ip;
        }
        $response = wp_remote_post(
            self::SITEVERIFY,
            array(
                'timeout' => 10,
                'body' => $body,
            )
        );
        if (is_wp_error($response)) {
            return array('ok' => false);
        }
        $decoded = json_decode((string) wp_remote_retrieve_body($response), true);
        return array('ok' => self::accepted($decoded));
    }
}
