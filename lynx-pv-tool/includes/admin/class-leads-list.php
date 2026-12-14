<?php
/**
 * Lead list, view, erase and CSV export.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Leads_List {
    public static function register() {
        add_action('admin_menu', array(self::class, 'menu'));
        add_action('admin_post_lynx_pv_tool_export_leads', array(self::class, 'export_csv'));
        add_action('admin_post_lynx_pv_tool_erase_lead', array(self::class, 'erase'));
        add_action('admin_post_lynx_pv_tool_purge_cache', array(self::class, 'purge_cache'));
    }

    public static function menu() {
        add_submenu_page(
            'lynx-pv-tool',
            __('Leads', 'lynx-pv-tool'),
            __('Leads', 'lynx-pv-tool'),
            'lynx_pv_tool_manage',
            'lynx-pv-tool-leads',
            array(self::class, 'render')
        );
    }

    public static function render() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            wp_die(esc_html__('You do not have permission to manage this tool.', 'lynx-pv-tool'));
        }
        $ref = isset($_GET['lead']) ? sanitize_text_field(wp_unslash($_GET['lead'])) : '';
        echo '<div class="wrap lynx-pv-tool-admin"><h1>' . esc_html__('Leads', 'lynx-pv-tool') . '</h1>';
        if (Lynx_Pv_Tool_Encryption::key_bytes() === null) {
            echo '<div class="notice notice-error"><p>' . esc_html__('The encryption key is missing, so stored leads cannot be read.', 'lynx-pv-tool') . '</p></div>';
        }
        if ($ref !== '') {
            self::render_one($ref);
            echo '</div>';
            return;
        }
        $page = isset($_GET['paged']) ? max(1, (int) $_GET['paged']) : 1;
        $rows = Lynx_Pv_Tool_Leads_Store::list_page($page, 20);
        $export = wp_nonce_url(admin_url('admin-post.php?action=lynx_pv_tool_export_leads'), 'lynx_pv_tool_export_leads');
        echo '<p><a class="button" href="' . esc_url($export) . '">' . esc_html__('Download CSV', 'lynx-pv-tool') . '</a></p>';
        echo '<table class="widefat striped"><thead><tr>';
        echo '<th>' . esc_html__('Reference', 'lynx-pv-tool') . '</th>';
        echo '<th>' . esc_html__('Stored', 'lynx-pv-tool') . '</th>';
        echo '<th>' . esc_html__('Organisation', 'lynx-pv-tool') . '</th>';
        echo '<th>' . esc_html__('Marketing', 'lynx-pv-tool') . '</th>';
        echo '<th>' . esc_html__('NZC Solar referral', 'lynx-pv-tool') . '</th>';
        echo '</tr></thead><tbody>';
        if ($rows === array()) {
            echo '<tr><td colspan="5">' . esc_html__('No requests stored.', 'lynx-pv-tool') . '</td></tr>';
        }
        foreach ($rows as $row) {
            $org = (string) ($row['payload']['contact']['organisation'] ?? '');
            if (!empty($row['erased'])) {
                $org = __('Erased', 'lynx-pv-tool');
            }
            $url = admin_url('admin.php?page=lynx-pv-tool-leads&lead=' . rawurlencode((string) $row['ref']));
            echo '<tr>';
            echo '<td><a href="' . esc_url($url) . '">' . esc_html((string) $row['ref']) . '</a></td>';
            echo '<td>' . esc_html((string) $row['created_at']) . '</td>';
            echo '<td>' . esc_html($org) . '</td>';
            echo '<td>' . esc_html(!empty($row['marketing']) ? __('Yes', 'lynx-pv-tool') : __('No', 'lynx-pv-tool')) . '</td>';
            echo '<td>' . esc_html(!empty($row['nzc']) ? __('Recorded, not sent', 'lynx-pv-tool') : __('No', 'lynx-pv-tool')) . '</td>';
            echo '</tr>';
        }
        echo '</tbody></table>';
        $total = Lynx_Pv_Tool_Leads_Store::count_all();
        $pager = self::pager($page, $total, 20);
        if ($pager['pages'] > 1) {
            echo '<div class="tablenav"><div class="tablenav-pages">';
            if ($pager['has_prev']) {
                $prev = add_query_arg('paged', (string) $pager['prev'], admin_url('admin.php?page=lynx-pv-tool-leads'));
                echo '<a class="button" href="' . esc_url($prev) . '">' . esc_html__('Previous page', 'lynx-pv-tool') . '</a> ';
            }
            echo '<span class="paging-input">' . esc_html(sprintf(
                /* translators: 1: current page, 2: total pages */
                __('Page %1$d of %2$d', 'lynx-pv-tool'),
                (int) $pager['page'],
                (int) $pager['pages']
            )) . '</span>';
            if ($pager['has_next']) {
                $next = add_query_arg('paged', (string) $pager['next'], admin_url('admin.php?page=lynx-pv-tool-leads'));
                echo ' <a class="button" href="' . esc_url($next) . '">' . esc_html__('Next page', 'lynx-pv-tool') . '</a>';
            }
            echo '</div></div>';
        }
        echo '</div>';
    }

    /**
     * @return array{page: int, pages: int, total: int, has_prev: bool, has_next: bool, prev: int|null, next: int|null}
     */
    public static function pager($page, $total, $per_page = 20) {
        $page = max(1, (int) $page);
        $per_page = max(1, (int) $per_page);
        $total = max(0, (int) $total);
        $pages = $total === 0 ? 1 : (int) ceil($total / $per_page);
        if ($page > $pages) {
            $page = $pages;
        }
        return array(
            'page' => $page,
            'pages' => $pages,
            'total' => $total,
            'has_prev' => $page > 1,
            'has_next' => $page < $pages,
            'prev' => $page > 1 ? $page - 1 : null,
            'next' => $page < $pages ? $page + 1 : null,
        );
    }

    private static function render_one($ref) {
        $row = Lynx_Pv_Tool_Leads_Store::get_by_ref($ref);
        if ($row === null) {
            echo '<p>' . esc_html__('That request was not found.', 'lynx-pv-tool') . '</p>';
            return;
        }
        echo '<p><a href="' . esc_url(admin_url('admin.php?page=lynx-pv-tool-leads')) . '">' . esc_html__('Back to leads', 'lynx-pv-tool') . '</a></p>';
        echo '<p><strong>' . esc_html((string) $row['ref']) . '</strong> · ' . esc_html((string) $row['created_at']) . '</p>';
        if (!empty($row['erased']) || !is_array($row['payload'])) {
            echo '<p>' . esc_html__('This request has been erased.', 'lynx-pv-tool') . '</p>';
            return;
        }
        $contact = $row['payload']['contact'] ?? array();
        echo '<table class="widefat striped"><tbody>';
        foreach (array('name' => 'Name', 'organisation' => 'Organisation', 'role' => 'Role', 'email' => 'Email', 'phone' => 'Phone') as $key => $label) {
            echo '<tr><th scope="row">' . esc_html__($label, 'lynx-pv-tool') . '</th><td>' . esc_html((string) ($contact[$key] ?? '')) . '</td></tr>';
        }
        echo '<tr><th scope="row">' . esc_html__('Marketing opt-in', 'lynx-pv-tool') . '</th><td>' . esc_html(!empty($row['marketing']) ? 'yes' : 'no') . '</td></tr>';
        echo '<tr><th scope="row">' . esc_html__('NZC Solar referral', 'lynx-pv-tool') . '</th><td>' . esc_html(!empty($row['nzc']) ? 'recorded, not sent' : 'no') . '</td></tr>';
        echo '<tr><th scope="row">' . esc_html__('Wording hash', 'lynx-pv-tool') . '</th><td><code>' . esc_html((string) $row['wording_hash']) . '</code></td></tr>';
        echo '<tr><th scope="row">' . esc_html__('Privacy notice version', 'lynx-pv-tool') . '</th><td>' . esc_html((string) $row['privacy_notice_version']) . '</td></tr>';
        $design = is_array($row['payload']['design'] ?? null) ? $row['payload']['design'] : array();
        $shades = $design['roofShading'] ?? array();
        $shade_text = is_array($shades) ? implode(', ', array_map('strval', $shades)) : (string) $shades;
        echo '<tr><th scope="row">' . esc_html__('Shading on the roof', 'lynx-pv-tool') . '</th><td>' . esc_html($shade_text !== '' ? $shade_text : 'none') . '</td></tr>';
        echo '</tbody></table>';
        echo '<h2>' . esc_html__('Submitted assessment', 'lynx-pv-tool') . '</h2>';
        echo '<pre class="lynx-pv-tool-json">' . esc_html((string) wp_json_encode($row['payload'], JSON_PRETTY_PRINT)) . '</pre>';
        $erase = admin_url('admin-post.php');
        echo '<form method="post" action="' . esc_url($erase) . '">';
        echo '<input type="hidden" name="action" value="lynx_pv_tool_erase_lead" />';
        echo '<input type="hidden" name="ref" value="' . esc_attr((string) $row['ref']) . '" />';
        wp_nonce_field('lynx_pv_tool_erase_lead_' . $row['ref']);
        submit_button(__('Erase this request', 'lynx-pv-tool'), 'delete');
        echo '</form>';
    }

    public static function export_csv() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            wp_die(esc_html__('You do not have permission to manage this tool.', 'lynx-pv-tool'));
        }
        check_admin_referer('lynx_pv_tool_export_leads');
        $rows = array();
        $page = 1;
        $total = Lynx_Pv_Tool_Leads_Store::count_all();
        while (($page - 1) * 100 < max(1, $total)) {
            $batch = Lynx_Pv_Tool_Leads_Store::list_page($page, 100);
            if ($batch === array()) {
                break;
            }
            foreach ($batch as $row) {
                $rows[] = $row;
            }
            $page++;
            if ($page > 50) {
                break;
            }
        }
        self::audit('csv_export', count($rows));
        nocache_headers();
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="lynx-pv-tool-leads.csv"');
        $out = fopen('php://output', 'w');
        if ($out === false) {
            exit;
        }
        fputcsv($out, array('ref', 'created_at', 'name', 'organisation', 'role', 'email', 'phone', 'marketing_opt_in', 'nzc_referral_opt_in', 'postcode', 'site_type', 'kwp', 'annual_kwh', 'roof_shading'));
        foreach ($rows as $row) {
            $payload = is_array($row['payload']) ? $row['payload'] : array();
            $contact = is_array($payload['contact'] ?? null) ? $payload['contact'] : array();
            $site = is_array($payload['site'] ?? null) ? $payload['site'] : array();
            $design = is_array($payload['design'] ?? null) ? $payload['design'] : array();
            $energy = is_array($payload['energy'] ?? null) ? $payload['energy'] : array();
            $cells = array(
                $row['ref'],
                $row['created_at'],
                $contact['name'] ?? '',
                $contact['organisation'] ?? '',
                $contact['role'] ?? '',
                $contact['email'] ?? '',
                $contact['phone'] ?? '',
                !empty($row['marketing']) ? '1' : '0',
                !empty($row['nzc']) ? '1' : '0',
                $site['postcode'] ?? '',
                $site['siteType'] ?? '',
                $design['kwpTotal'] ?? '',
                $energy['annualKwh'] ?? '',
                is_array($design['roofShading'] ?? null) ? implode(', ', array_map('strval', $design['roofShading'])) : (string) ($design['roofShading'] ?? ''),
            );
            // What a visitor typed must open as text in a spreadsheet, never as a formula.
            fputcsv($out, array_map(array('Lynx_Pv_Tool_Schema', 'csv_cell'), $cells));
        }
        fclose($out);
        exit;
    }

    public static function erase() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            wp_die(esc_html__('You do not have permission to manage this tool.', 'lynx-pv-tool'));
        }
        $ref = isset($_POST['ref']) ? sanitize_text_field(wp_unslash($_POST['ref'])) : '';
        check_admin_referer('lynx_pv_tool_erase_lead_' . $ref);
        Lynx_Pv_Tool_Leads_Store::erase_ref($ref);
        self::audit('erase', 1);
        wp_safe_redirect(admin_url('admin.php?page=lynx-pv-tool-leads'));
        exit;
    }

    public static function purge_cache() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            wp_die(esc_html__('You do not have permission to manage this tool.', 'lynx-pv-tool'));
        }
        check_admin_referer('lynx_pv_tool_purge_cache');
        Lynx_Pv_Tool_Cache::purge_yield();
        wp_safe_redirect(admin_url('admin.php?page=lynx-pv-tool&tab=integrations&purged=1'));
        exit;
    }

    private static function audit($action, $count) {
        $log = get_option('lynx_pv_tool_audit_log', array());
        if (!is_array($log)) {
            $log = array();
        }
        $log[] = array(
            'at' => gmdate('c'),
            'user' => get_current_user_id(),
            'action' => $action,
            'count' => (int) $count,
        );
        if (count($log) > 200) {
            $log = array_slice($log, -200);
        }
        update_option('lynx_pv_tool_audit_log', $log, false);
    }
}
