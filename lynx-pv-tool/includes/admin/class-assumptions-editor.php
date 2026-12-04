<?php
/**
 * Overrides for shipped assumptions. A confirmed value needs an approver name.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Assumptions_Editor {
    public static function register() {
        add_action('admin_post_lynx_pv_tool_save_assumptions', array(self::class, 'save'));
    }

    public static function render() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            return;
        }
        $file = Lynx_Pv_Tool_Content::assumptions();
        $assumptions = is_array($file['assumptions'] ?? null) ? $file['assumptions'] : array();
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        echo '<input type="hidden" name="action" value="lynx_pv_tool_save_assumptions" />';
        wp_nonce_field('lynx_pv_tool_save_assumptions');
        echo '<p>' . esc_html__('Shipped defaults stay in the plugin file. Values saved here override them. An output that depends on an empty value stays hidden. Do not type an unsourced yield or a cost band without a source and a status.', 'lynx-pv-tool') . '</p>';
        echo '<table class="widefat striped"><thead><tr>';
        echo '<th>' . esc_html__('Key', 'lynx-pv-tool') . '</th>';
        echo '<th>' . esc_html__('Value', 'lynx-pv-tool') . '</th>';
        echo '<th>' . esc_html__('Unit', 'lynx-pv-tool') . '</th>';
        echo '<th>' . esc_html__('Status', 'lynx-pv-tool') . '</th>';
        echo '<th>' . esc_html__('Approved by', 'lynx-pv-tool') . '</th>';
        echo '<th>' . esc_html__('Source', 'lynx-pv-tool') . '</th>';
        echo '</tr></thead><tbody>';
        foreach ($assumptions as $key => $entry) {
            if (!is_array($entry)) {
                continue;
            }
            $value = $entry['value'];
            $shown = $value === null ? '' : (string) $value;
            echo '<tr>';
            echo '<th scope="row"><code>' . esc_html((string) $key) . '</code></th>';
            echo '<td><input type="text" name="assumptions[' . esc_attr((string) $key) . '][value]" value="' . esc_attr($shown) . '" /></td>';
            echo '<td>' . esc_html((string) ($entry['unit'] ?? '')) . '</td>';
            echo '<td><select name="assumptions[' . esc_attr((string) $key) . '][status]">';
            foreach (array('tbc' => __('To be confirmed', 'lynx-pv-tool'), 'confirmed' => __('Confirmed', 'lynx-pv-tool')) as $status => $label) {
                echo '<option value="' . esc_attr($status) . '"' . selected($entry['status'] ?? 'tbc', $status, false) . '>' . esc_html($label) . '</option>';
            }
            echo '</select></td>';
            echo '<td><input type="text" name="assumptions[' . esc_attr((string) $key) . '][approvedBy]" value="' . esc_attr((string) ($entry['approvedBy'] ?? '')) . '" /></td>';
            echo '<td><input type="text" class="regular-text" name="assumptions[' . esc_attr((string) $key) . '][source]" value="' . esc_attr((string) ($entry['source'] ?? '')) . '" /></td>';
            echo '</tr>';
        }
        echo '</tbody></table>';
        submit_button(__('Save assumptions', 'lynx-pv-tool'));
        echo '</form>';
        $audit = get_option('lynx_pv_tool_assumption_audit', array());
        if (is_array($audit) && $audit !== array()) {
            echo '<h2>' . esc_html__('Recent assumption changes', 'lynx-pv-tool') . '</h2><ul>';
            foreach (array_slice(array_reverse($audit), 0, 20) as $row) {
                if (!is_array($row)) {
                    continue;
                }
                echo '<li>' . esc_html((string) ($row['at'] ?? '') . ' · user ' . (string) ($row['user'] ?? '') . ' · ' . (string) ($row['key'] ?? '')) . '</li>';
            }
            echo '</ul>';
        }
    }

    public static function save() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            wp_die(esc_html__('You do not have permission to manage this tool.', 'lynx-pv-tool'));
        }
        check_admin_referer('lynx_pv_tool_save_assumptions');
        $posted = isset($_POST['assumptions']) && is_array($_POST['assumptions']) ? wp_unslash($_POST['assumptions']) : array();
        $current = Lynx_Pv_Tool_Content::assumptions();
        $known = is_array($current['assumptions'] ?? null) ? $current['assumptions'] : array();
        $overrides = get_option('lynx_pv_tool_assumption_overrides', array());
        if (!is_array($overrides)) {
            $overrides = array();
        }
        $audit = get_option('lynx_pv_tool_assumption_audit', array());
        if (!is_array($audit)) {
            $audit = array();
        }
        $user = get_current_user_id();
        foreach ($known as $key => $existing) {
            if (!isset($posted[$key]) || !is_array($posted[$key])) {
                continue;
            }
            $row = $posted[$key];
            $raw = trim((string) ($row['value'] ?? ''));
            if ($raw === '') {
                $value = null;
            } elseif (is_numeric($raw)) {
                $value = $raw + 0;
            } else {
                $value = sanitize_text_field($raw);
            }
            $status = (($row['status'] ?? '') === 'confirmed') ? 'confirmed' : 'tbc';
            $approved = sanitize_text_field($row['approvedBy'] ?? '');
            if ($status === 'confirmed' && $approved === '') {
                $status = 'tbc';
            }
            $source = sanitize_text_field($row['source'] ?? ($existing['source'] ?? ''));
            $next = array_merge(
                is_array($existing) ? $existing : array(),
                array(
                    'value' => $value,
                    'status' => $status,
                    'approvedBy' => $approved === '' ? null : $approved,
                    'source' => $source,
                )
            );
            $overrides[$key] = $next;
            $audit[] = array(
                'at' => gmdate('c'),
                'user' => $user,
                'key' => $key,
            );
        }
        if (count($audit) > 200) {
            $audit = array_slice($audit, -200);
        }
        update_option('lynx_pv_tool_assumption_overrides', $overrides, false);
        update_option('lynx_pv_tool_assumption_audit', $audit, false);
        wp_safe_redirect(admin_url('admin.php?page=lynx-pv-tool&tab=assumptions&updated=1'));
        exit;
    }
}
