<?php
/**
 * Runs only when the plugin is deleted from WordPress, not on deactivation.
 *
 * Drops the cache table, options, transients and the custom capability.
 * Drops the leads table only when the administrator ticked
 * "Delete all lead data on uninstall".
 *
 * @package LynxPvTool
 */

if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

$settings = get_option('lynx_pv_tool_settings');
$delete_leads = is_array($settings) && !empty($settings['delete_data_on_uninstall']);

global $wpdb;

$wpdb->query("DROP TABLE IF EXISTS {$wpdb->prefix}lynx_pv_tool_cache");
$wpdb->query("DROP TABLE IF EXISTS {$wpdb->prefix}lynx_pv_tool_rate");
if ($delete_leads) {
    $wpdb->query("DROP TABLE IF EXISTS {$wpdb->prefix}lynx_pv_tool_leads");
}

$like_transient = $wpdb->esc_like('_transient_lynx_pv_tool_') . '%';
$like_timeout = $wpdb->esc_like('_transient_timeout_lynx_pv_tool_') . '%';
$wpdb->query(
    $wpdb->prepare(
        "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s",
        $like_transient,
        $like_timeout
    )
);

wp_clear_scheduled_hook('lynx_pv_tool_purge_leads');

if (function_exists('wp_roles')) {
    $roles = wp_roles();
    if ($roles) {
        foreach (array_keys($roles->roles) as $role_name) {
            $role = get_role($role_name);
            if ($role) {
                $role->remove_cap('lynx_pv_tool_manage');
            }
        }
    }
}

delete_option('lynx_pv_tool_settings');
delete_option('lynx_pv_tool_db_version');
delete_option('lynx_pv_tool_assumption_overrides');
delete_option('lynx_pv_tool_assumption_audit');
delete_option('lynx_pv_tool_webhook_secret');
delete_option('lynx_pv_tool_audit_log');
