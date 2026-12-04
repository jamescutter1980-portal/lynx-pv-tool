<?php
/**
 * WordPress personal-data exporter and eraser.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Exporter {
    public static function register() {
        add_filter('wp_privacy_personal_data_exporters', array(self::class, 'register_exporter'));
        add_filter('wp_privacy_personal_data_erasers', array(self::class, 'register_eraser'));
    }

    /**
     * @param array<string, mixed> $exporters
     * @return array<string, mixed>
     */
    public static function register_exporter($exporters) {
        $exporters['lynx-pv-tool'] = array(
            'exporter_friendly_name' => __('Lynx PV tool requests', 'lynx-pv-tool'),
            'callback' => array(self::class, 'export'),
        );
        return $exporters;
    }

    /**
     * @param array<string, mixed> $erasers
     * @return array<string, mixed>
     */
    public static function register_eraser($erasers) {
        $erasers['lynx-pv-tool'] = array(
            'eraser_friendly_name' => __('Lynx PV tool requests', 'lynx-pv-tool'),
            'callback' => array(self::class, 'erase'),
        );
        return $erasers;
    }

    /**
     * @return array<string, mixed>
     */
    public static function export($email, $page = 1) {
        $data = array();
        if ((int) $page === 1) {
            foreach (Lynx_Pv_Tool_Leads_Store::all_for_email((string) $email) as $row) {
                if (!empty($row['erased']) || !is_array($row['payload'])) {
                    continue;
                }
                $contact = $row['payload']['contact'] ?? array();
                $data[] = array(
                    'group_id' => 'lynx-pv-tool',
                    'group_label' => __('Lynx PV tool requests', 'lynx-pv-tool'),
                    'item_id' => 'lynx-pv-tool-' . $row['ref'],
                    'data' => array(
                        array('name' => __('Reference', 'lynx-pv-tool'), 'value' => $row['ref']),
                        array('name' => __('Created', 'lynx-pv-tool'), 'value' => $row['created_at']),
                        array('name' => __('Name', 'lynx-pv-tool'), 'value' => (string) ($contact['name'] ?? '')),
                        array('name' => __('Organisation', 'lynx-pv-tool'), 'value' => (string) ($contact['organisation'] ?? '')),
                        array('name' => __('Email', 'lynx-pv-tool'), 'value' => (string) ($contact['email'] ?? '')),
                        array('name' => __('Phone', 'lynx-pv-tool'), 'value' => (string) ($contact['phone'] ?? '')),
                        array('name' => __('Marketing opt-in', 'lynx-pv-tool'), 'value' => $row['marketing'] ? 'yes' : 'no'),
                        array('name' => __('NZC Solar referral opt-in', 'lynx-pv-tool'), 'value' => $row['nzc'] ? 'yes' : 'no'),
                    ),
                );
            }
        }
        return array(
            'data' => $data,
            'done' => true,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public static function erase($email, $page = 1) {
        $removed = 0;
        $retained = 0;
        if ((int) $page === 1) {
            foreach (Lynx_Pv_Tool_Leads_Store::all_for_email((string) $email) as $row) {
                if (!empty($row['erased'])) {
                    continue;
                }
                if (Lynx_Pv_Tool_Leads_Store::erase_ref($row['ref'])) {
                    $removed++;
                } else {
                    $retained++;
                }
            }
        }
        return array(
            'items_removed' => $removed,
            'items_retained' => $retained,
            'messages' => array(),
            'done' => true,
        );
    }
}
