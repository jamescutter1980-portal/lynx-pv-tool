<?php
/**
 * libsodium secretbox for lead payloads. The key stays in the environment.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Encryption {
    public static function key_bytes() {
        $raw = getenv('LYNX_PV_TOOL_LEAD_KEY');
        if ((!is_string($raw) || $raw === '') && defined('LYNX_PV_TOOL_LEAD_KEY')) {
            $raw = LYNX_PV_TOOL_LEAD_KEY;
        }
        if (!is_string($raw) || $raw === '') {
            return null;
        }
        $bin = base64_decode($raw, true);
        if ($bin !== false && strlen($bin) === SODIUM_CRYPTO_SECRETBOX_KEYBYTES) {
            return $bin;
        }
        if (ctype_xdigit($raw) && strlen($raw) === 64) {
            $decoded = hex2bin($raw);
            return $decoded === false ? null : $decoded;
        }
        return null;
    }

    /**
     * @return array{nonce: string, ciphertext: string}|null
     */
    public static function encrypt($plaintext) {
        $key = self::key_bytes();
        if ($key === null) {
            return null;
        }
        $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
        $cipher = sodium_crypto_secretbox((string) $plaintext, $nonce, $key);
        return array(
            'nonce' => base64_encode($nonce),
            'ciphertext' => base64_encode($cipher),
        );
    }

    public static function decrypt($ciphertext_b64, $nonce_b64) {
        $key = self::key_bytes();
        if ($key === null) {
            return null;
        }
        $cipher = base64_decode((string) $ciphertext_b64, true);
        $nonce = base64_decode((string) $nonce_b64, true);
        if ($cipher === false || $nonce === false || strlen($nonce) !== SODIUM_CRYPTO_SECRETBOX_NONCEBYTES) {
            return null;
        }
        $plain = sodium_crypto_secretbox_open($cipher, $nonce, $key);
        return $plain === false ? null : $plain;
    }
}
