<?php
/**
 * Encrypted lead rows.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Leads_Store {
    public static function table() {
        global $wpdb;
        return $wpdb->prefix . 'lynx_pv_tool_leads';
    }

    /**
     * @param array<string, mixed> $payload
     * @return array{ok: bool, ref?: string, error?: string}
     */
    public static function insert($payload, $marketing, $nzc, $wording_hash, $privacy_version) {
        $ref = Lynx_Pv_Tool_Schema::reference();
        $payload['ref'] = $ref;
        $payload['createdAt'] = gmdate('c');
        $sealed = Lynx_Pv_Tool_Encryption::encrypt((string) wp_json_encode($payload));
        if ($sealed === null) {
            return array('ok' => false, 'error' => 'key_missing');
        }
        global $wpdb;
        $ok = $wpdb->insert(
            self::table(),
            array(
                'ref' => $ref,
                'created_at' => current_time('mysql', true),
                'nonce_b64' => $sealed['nonce'],
                'ciphertext' => $sealed['ciphertext'],
                'marketing_opt_in' => $marketing ? 1 : 0,
                'nzc_referral_opt_in' => $nzc ? 1 : 0,
                'consent_wording_hash' => (string) $wording_hash,
                'privacy_notice_version' => (string) $privacy_version,
                'erased' => 0,
            ),
            array('%s', '%s', '%s', '%s', '%d', '%d', '%s', '%s', '%d')
        );
        if (!$ok) {
            return array('ok' => false, 'error' => 'store');
        }
        return array('ok' => true, 'ref' => $ref);
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function get_by_ref($ref) {
        global $wpdb;
        $row = $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . self::table() . ' WHERE ref = %s', $ref), ARRAY_A);
        if (!is_array($row)) {
            return null;
        }
        return self::hydrate($row);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public static function list_page($page, $per_page) {
        global $wpdb;
        $page = max(1, (int) $page);
        $per_page = max(1, min(100, (int) $per_page));
        $offset = ($page - 1) * $per_page;
        $rows = $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . self::table() . ' ORDER BY id DESC LIMIT %d OFFSET %d', $per_page, $offset), ARRAY_A);
        $out = array();
        foreach ((array) $rows as $row) {
            $out[] = self::hydrate($row);
        }
        return $out;
    }

    public static function count_all() {
        global $wpdb;
        return (int) $wpdb->get_var('SELECT COUNT(*) FROM ' . self::table());
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    public static function hydrate($row) {
        $payload = null;
        if (empty($row['erased'])) {
            $plain = Lynx_Pv_Tool_Encryption::decrypt((string) $row['ciphertext'], (string) $row['nonce_b64']);
            if (is_string($plain)) {
                $decoded = json_decode($plain, true);
                $payload = is_array($decoded) ? $decoded : null;
            }
        }
        return array(
            'ref' => (string) $row['ref'],
            'created_at' => (string) $row['created_at'],
            'marketing' => (int) $row['marketing_opt_in'] === 1,
            'nzc' => (int) $row['nzc_referral_opt_in'] === 1,
            'wording_hash' => (string) $row['consent_wording_hash'],
            'privacy_notice_version' => (string) $row['privacy_notice_version'],
            'erased' => (int) $row['erased'] === 1,
            'payload' => $payload,
        );
    }

    public static function erase_ref($ref) {
        global $wpdb;
        return (bool) $wpdb->update(
            self::table(),
            array(
                'ciphertext' => '',
                'nonce_b64' => '',
                'erased' => 1,
            ),
            array('ref' => $ref),
            array('%s', '%s', '%d'),
            array('%s')
        );
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public static function all_for_email($email) {
        $email = strtolower(trim($email));
        $matches = array();
        $page = 1;
        $total = self::count_all();
        while (($page - 1) * 100 < $total) {
            foreach (self::list_page($page, 100) as $row) {
                $row_email = strtolower((string) ($row['payload']['contact']['email'] ?? ''));
                if ($row_email !== '' && $row_email === $email) {
                    $matches[] = $row;
                }
            }
            $page++;
        }
        return $matches;
    }

    public static function purge_expired() {
        $settings = Lynx_Pv_Tool_Options::get();
        $days = (string) ($settings['retention_days'] ?? '');
        if ($days === '' || strtolower($days) === 'indefinite' || (int) $days < 1) {
            return 0;
        }
        global $wpdb;
        $cutoff = gmdate('Y-m-d H:i:s', time() - ((int) $days * DAY_IN_SECONDS));
        return (int) $wpdb->query($wpdb->prepare('DELETE FROM ' . self::table() . ' WHERE created_at < %s', $cutoff));
    }
}
