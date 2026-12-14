<?php
/**
 * Settings screen. Capability lynx_pv_tool_manage.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Settings {
    public static function register() {
        add_action('admin_init', array(self::class, 'register_setting'));
        add_action('admin_menu', array(self::class, 'menu'));
        add_action('admin_enqueue_scripts', array(self::class, 'assets'));
        add_action('admin_notices', array(self::class, 'notices'));
        add_action('admin_post_lynx_pv_tool_load_example_costs', array('Lynx_Pv_Tool_Economics', 'load_example'));
        add_action('admin_post_lynx_pv_tool_clear_costs', array('Lynx_Pv_Tool_Economics', 'clear_costs'));
    }

    public static function register_setting() {
        register_setting(
            'lynx_pv_tool_settings_group',
            'lynx_pv_tool_settings',
            array(
                'type' => 'array',
                'sanitize_callback' => array('Lynx_Pv_Tool_Options', 'sanitize'),
                'default' => Lynx_Pv_Tool_Options::defaults(),
                'capability' => 'lynx_pv_tool_manage',
            )
        );
    }

    public static function menu() {
        add_menu_page(
            __('Lynx PV Tool', 'lynx-pv-tool'),
            __('Lynx PV Tool', 'lynx-pv-tool'),
            'lynx_pv_tool_manage',
            'lynx-pv-tool',
            array(self::class, 'render'),
            'dashicons-admin-site-alt3',
            58
        );
        add_submenu_page(
            'lynx-pv-tool',
            __('Settings', 'lynx-pv-tool'),
            __('Settings', 'lynx-pv-tool'),
            'lynx_pv_tool_manage',
            'lynx-pv-tool',
            array(self::class, 'render')
        );
    }

    public static function assets($hook) {
        if (strpos((string) $hook, 'lynx-pv-tool') === false) {
            return;
        }
        wp_enqueue_style('lynx-pv-tool-admin', LYNX_PV_TOOL_URL . 'assets/admin.css', array(), LYNX_PV_TOOL_VERSION);
    }

    public static function notices() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            return;
        }
        $settings = Lynx_Pv_Tool_Options::get();
        if (Lynx_Pv_Tool_Demo::enabled($settings)) {
            echo '<div class="notice notice-warning"><p>' . esc_html__('Lynx PV Tool demo mode is on. A failed postcode or solar lookup uses the bundled Warrington sample, and the page says so. Turn demo mode off on a live site.', 'lynx-pv-tool') . '</p></div>';
        }
        if (!Lynx_Pv_Tool_Economics::costs_filled($settings)) {
            echo '<div class="notice notice-warning"><p>' . esc_html__('Lynx PV Tool has no roof rate and no size band, so visitors do not see an installation cost. The size bands are the fallback when a roof rate is empty.', 'lynx-pv-tool') . '</p></div>';
        }
        $turnstile_secret = function_exists('get_option') ? (string) get_option('lynx_pv_tool_turnstile_secret', '') : '';
        if (!Lynx_Pv_Tool_Turnstile::required($settings['turnstile_site_key'] ?? '', $turnstile_secret)) {
            echo '<div class="notice notice-info"><p>' . esc_html__('Cloudflare Turnstile is not set. The consultation form is checked with the honeypot and the timing check only.', 'lynx-pv-tool') . '</p></div>';
        }
        $screen = function_exists('get_current_screen') ? get_current_screen() : null;
        $on_tool = $screen && strpos((string) $screen->id, 'lynx-pv-tool') !== false;
        $on_dashboard = $screen && $screen->id === 'dashboard';
        if ($on_tool || !$on_dashboard) {
            return;
        }
        if (Lynx_Pv_Tool_Encryption::key_bytes() === null) {
            echo '<div class="notice notice-error"><p>' . esc_html__('Lynx PV Tool cannot store leads until LYNX_PV_TOOL_LEAD_KEY is set in wp-config.php. Leads are not stored in plaintext.', 'lynx-pv-tool') . '</p></div>';
        }
        if (trim((string) $settings['notify_emails']) === '') {
            echo '<div class="notice notice-warning"><p>' . esc_html__('Lynx PV Tool has no notification inbox. Leads can be stored, and no email will be sent.', 'lynx-pv-tool') . '</p></div>';
        }
        if ((string) $settings['privacy_notice_version'] === '') {
            echo '<div class="notice notice-info"><p>' . esc_html__('The privacy notice version is empty. Set it when the notice that covers this tool is approved.', 'lynx-pv-tool') . '</p></div>';
        }
    }

    /**
     * @param array<string, mixed> $settings
     */
    private static function render_status($settings) {
        $items = array();
        if (Lynx_Pv_Tool_Encryption::key_bytes() === null) {
            $items[] = array('error', __('Lynx PV Tool cannot store leads until LYNX_PV_TOOL_LEAD_KEY is set in wp-config.php. Leads are not stored in plaintext.', 'lynx-pv-tool'));
        }
        if (trim((string) $settings['notify_emails']) === '') {
            $items[] = array('warning', __('Lynx PV Tool has no notification inbox. Leads can be stored, and no email will be sent.', 'lynx-pv-tool'));
        }
        if (!Lynx_Pv_Tool_Economics::costs_filled($settings)) {
            $items[] = array('warning', __('No roof rate and no size band are saved, so visitors do not see an installation cost.', 'lynx-pv-tool'));
        }
        $turnstile_secret = function_exists('get_option') ? (string) get_option('lynx_pv_tool_turnstile_secret', '') : '';
        if (!Lynx_Pv_Tool_Turnstile::required($settings['turnstile_site_key'] ?? '', $turnstile_secret)) {
            $items[] = array('info', __('Cloudflare Turnstile is not set. The consultation form is checked with the honeypot and the timing check only.', 'lynx-pv-tool'));
        }
        $tile_counts = Lynx_Pv_Tool_Tiles::month_counts();
        foreach (array('basemap' => __('street map', 'lynx-pv-tool'), 'imagery' => __('aerial imagery', 'lynx-pv-tool')) as $layer => $label) {
            $limit = Lynx_Pv_Tool_Tiles::warn_level($settings['tile_warn_' . $layer] ?? '');
            if ($limit > 0 && (int) $tile_counts[$layer] >= $limit) {
                $items[] = array('warning', sprintf(__('Map tiles for the %1$s have passed the monthly warning of %2$s. This month: %3$s.', 'lynx-pv-tool'), $label, (string) $limit, (string) $tile_counts[$layer]));
            }
        }
        if ((string) $settings['privacy_notice_version'] === '') {
            $items[] = array('info', __('The privacy notice version is empty. Set it when the notice that covers this tool is approved.', 'lynx-pv-tool'));
        }
        if ($items === array()) {
            return;
        }
        echo '<div class="lynx-pv-tool-notices">';
        foreach ($items as $item) {
            if ($item[1] === '') {
                continue;
            }
            echo '<div class="lynx-pv-tool-status lynx-pv-tool-status-' . esc_attr($item[0]) . '"><p>' . esc_html($item[1]) . '</p></div>';
        }
        echo '</div>';
    }

    public static function render() {
        if (!current_user_can('lynx_pv_tool_manage')) {
            wp_die(esc_html__('You do not have permission to manage this tool.', 'lynx-pv-tool'));
        }
        $tab = isset($_GET['tab']) ? sanitize_key(wp_unslash($_GET['tab'])) : 'general';
        $tabs = array(
            'general' => __('General', 'lynx-pv-tool'),
            'contact' => __('Contact handling', 'lynx-pv-tool'),
            'costs' => __('Costs and payback', 'lynx-pv-tool'),
            'assumptions' => __('Assumptions and flags', 'lynx-pv-tool'),
            'privacy' => __('Privacy', 'lynx-pv-tool'),
            'integrations' => __('Integrations', 'lynx-pv-tool'),
        );
        if (!isset($tabs[$tab])) {
            $tab = 'general';
        }
        $settings = Lynx_Pv_Tool_Options::get();
        $logos = Lynx_Pv_Tool_Public_Config::logos($settings);
        echo '<div class="wrap lynx-pv-tool-admin">';
        echo '<header class="lynx-pv-tool-admin-brand">';
        echo '<img src="' . esc_url($logos['onDark']) . '" alt="' . esc_attr($logos['alt']) . '" width="240" />';
        echo '<div>';
        echo '<h1>' . esc_html__('Lynx PV Tool', 'lynx-pv-tool') . '</h1>';
        echo '<p class="lynx-pv-tool-version">' . esc_html(sprintf(__('Plugin version %s', 'lynx-pv-tool'), LYNX_PV_TOOL_VERSION)) . '</p>';
        echo '<p>' . esc_html__('Draft tool. Do not install it on the live site until Matt Shaw has approved the copy, the figures and the go-live.', 'lynx-pv-tool') . '</p>';
        echo '</div></header>';
        echo '<hr class="wp-header-end" />';
        // WordPress prints "Settings saved." for pages under Settings only; this page is its own menu.
        settings_errors();
        self::render_status($settings);
        echo '<nav class="nav-tab-wrapper">';
        foreach ($tabs as $id => $label) {
            $url = admin_url('admin.php?page=lynx-pv-tool&tab=' . $id);
            $class = $id === $tab ? 'nav-tab nav-tab-active' : 'nav-tab';
            echo '<a class="' . esc_attr($class) . '" href="' . esc_url($url) . '">' . esc_html($label) . '</a>';
        }
        echo '</nav>';
        if ($tab === 'assumptions') {
            Lynx_Pv_Tool_Assumptions_Editor::render();
            echo '</div>';
            return;
        }
        if ($tab === 'costs') {
            self::cost_banner($settings);
        }
        echo '<form method="post" action="options.php">';
        settings_fields('lynx_pv_tool_settings_group');
        echo '<table class="form-table" role="presentation">';
        if ($tab === 'general') {
            self::checkbox_row('demo_mode', __('Demo mode', 'lynx-pv-tool'), $settings, __('Off on a real site. When it is on, a failed postcode lookup or solar request uses a bundled Warrington sample, and visitors see "Demo mode: sample location and solar data". The Playground blueprint turns this on. It does not invent a Lynx price.', 'lynx-pv-tool'));
            self::text_row('tool_title', __('Public tool title', 'lynx-pv-tool'), $settings, __('Leave blank to use the working name from the copy file.', 'lynx-pv-tool'));
            self::text_row('consultation_url', __('Consultation page URL', 'lynx-pv-tool'), $settings, __('Optional. If empty, the tool confirms the request on the page and does not promise a response time.', 'lynx-pv-tool'));
            self::text_row('privacy_notice_url', __('Privacy notice URL', 'lynx-pv-tool'), $settings, '');
            self::text_row('terms_of_use_url', __('Terms of Use URL', 'lynx-pv-tool'), $settings, __('Leave empty until the public page is published. The footer link is hidden while this is empty.', 'lynx-pv-tool'));
            self::text_row('privacy_notice_version', __('Privacy notice version', 'lynx-pv-tool'), $settings, __('Stored with each consent record. Leave empty until the notice is approved.', 'lynx-pv-tool'));
            self::text_row('contact_path', __('Contact page path', 'lynx-pv-tool'), $settings, __('Relative path used when no public email is set.', 'lynx-pv-tool'));
            echo '<tr><th scope="row"><label for="lynx-logo-descriptor">' . esc_html__('Logo descriptor', 'lynx-pv-tool') . '</label></th><td>';
            echo '<select id="lynx-logo-descriptor" name="lynx_pv_tool_settings[logo_descriptor]">';
            echo '<option value="title-case"' . selected($settings['logo_descriptor'] ?? 'title-case', 'title-case', false) . '>' . esc_html__('Title case: Sustainable / Solutions', 'lynx-pv-tool') . '</option>';
            echo '<option value="lowercase"' . selected($settings['logo_descriptor'] ?? 'title-case', 'lowercase', false) . '>' . esc_html__('Lowercase descriptor (not supplied)', 'lynx-pv-tool') . '</option>';
            echo '</select>';
            echo '<p class="description">' . esc_html__('James Cutter supplied the title-case lockup for this draft. That is the default. The lowercase descriptor is not shipped, so the title-case files stay on screen until Matt Shaw confirms a change. Matt still signs the tool off before it goes live.', 'lynx-pv-tool') . '</p>';
            echo '</td></tr>';
        } elseif ($tab === 'costs') {
            self::render_costs($settings);
        } elseif ($tab === 'contact') {
            self::text_row('notify_emails', __('Notification inbox', 'lynx-pv-tool'), $settings, __('Internal addresses, separated by commas. Leave empty to store leads without sending email. Do not guess a public address.', 'lynx-pv-tool'));
            self::text_row('public_email', __('Public email', 'lynx-pv-tool'), $settings, __('Shown in the tool only when set. Leave empty to hide it.', 'lynx-pv-tool'));
            self::text_row('public_phone', __('Public phone', 'lynx-pv-tool'), $settings, __('Shown in the tool only when set. Leave empty to hide it.', 'lynx-pv-tool'));
            self::text_row('from_name', __('From name', 'lynx-pv-tool'), $settings, __('The from address is left to the site mail setup.', 'lynx-pv-tool'));
        } elseif ($tab === 'privacy') {
            self::text_row('retention_days', __('Retention', 'lynx-pv-tool'), $settings, __('Keep indefinitely is the default. Enquiries are not deleted automatically. Type a number of days only if a limit is chosen later. Manual delete and the CSV export stay available.', 'lynx-pv-tool'));
            self::checkbox_row('delete_data_on_uninstall', __('Delete all lead data on uninstall', 'lynx-pv-tool'), $settings, __('Off by default. If you tick this, deleting the plugin also deletes stored leads. Leave it unticked to keep leads when the plugin is removed.', 'lynx-pv-tool'));
        } else {
            self::checkbox_row('show_payback', __('Show payback from configured cost bands', 'lynx-pv-tool'), $settings, __('Off. Also stays hidden while cost bands are empty. A visitor can still enter their own cost figure.', 'lynx-pv-tool'));
            self::checkbox_row('show_carbon', __('Show carbon figures', 'lynx-pv-tool'), $settings, __('On. The DESNZ 2025 factor is filled in and can be edited on the costs tab. Year 1 and the analysis period are shown in tonnes. No tree or car equivalent is shown.', 'lynx-pv-tool'));
            self::checkbox_row('pdf_requires_lead', __('Require the consultation form before the PDF', 'lynx-pv-tool'), $settings, __('On. The report is available after the form is submitted. The PDF says a member of the team will be in touch, and it does not promise a response time.', 'lynx-pv-tool'));
            self::checkbox_row('output_jsonld', __('Output JSON-LD on the tool page', 'lynx-pv-tool'), $settings, __('Off. It does not describe the tool as free.', 'lynx-pv-tool'));
            self::checkbox_row('include_agricultural', __('Include agricultural as a site type', 'lynx-pv-tool'), $settings, __('On until agricultural sites are confirmed or removed (PVF-Q1b).', 'lynx-pv-tool'));
            echo '<tr><th scope="row"><label for="lynx-crm-mode">' . esc_html__('CRM mode', 'lynx-pv-tool') . '</label></th><td>';
            echo '<select id="lynx-crm-mode" name="lynx_pv_tool_settings[crm_mode]">';
            echo '<option value="email"' . selected($settings['crm_mode'], 'email', false) . '>' . esc_html__('Email only', 'lynx-pv-tool') . '</option>';
            echo '<option value="webhook"' . selected($settings['crm_mode'], 'webhook', false) . '>' . esc_html__('Email plus signed webhook', 'lynx-pv-tool') . '</option>';
            echo '</select>';
            echo '<p class="description">' . esc_html__('HubSpot and solarVis are not connected. Choose one only after the destination is confirmed.', 'lynx-pv-tool') . '</p>';
            echo '</td></tr>';
            self::text_row('webhook_url', __('Webhook URL', 'lynx-pv-tool'), $settings, __('https only. The address must pass WordPress\'s URL check. Anything else is not saved. This is not an NZC Solar address.', 'lynx-pv-tool'));
            echo '<tr><th scope="row"><label for="lynx-webhook-secret">' . esc_html__('Webhook secret', 'lynx-pv-tool') . '</label></th><td>';
            echo '<input id="lynx-webhook-secret" class="regular-text" type="password" name="lynx_pv_tool_webhook_secret_new" value="" autocomplete="new-password" />';
            $secret_note = Lynx_Pv_Tool_Options::webhook_secret_is_set()
                ? __('A secret is stored. Leave this blank to keep it. It is never shown again.', 'lynx-pv-tool')
                : __('No secret is stored.', 'lynx-pv-tool');
            echo '<p class="description">' . esc_html($secret_note) . ' ' . esc_html__('The signature is sha256= and the HMAC-SHA256 of the raw JSON body. That body includes timestamp, a Unix time in seconds. The same time is sent in X-Lynx-Pv-Tool-Timestamp so the receiver can refuse a replay.', 'lynx-pv-tool') . '</p>';
            echo '</td></tr>';
            echo '<tr><th scope="row"><label for="lynx-trust-proxy">' . esc_html__('Visitor address', 'lynx-pv-tool') . '</label></th><td>';
            echo '<select id="lynx-trust-proxy" name="lynx_pv_tool_settings[trust_proxy_header]">';
            $trust = (string) ($settings['trust_proxy_header'] ?? '');
            echo '<option value=""' . selected($trust, '', false) . '>' . esc_html__('Off. Use the connection address only.', 'lynx-pv-tool') . '</option>';
            echo '<option value="cf-connecting-ip"' . selected($trust, 'cf-connecting-ip', false) . '>' . esc_html__('Behind Cloudflare (CF-Connecting-IP)', 'lynx-pv-tool') . '</option>';
            echo '<option value="x-forwarded-for"' . selected($trust, 'x-forwarded-for', false) . '>' . esc_html__('Behind a reverse proxy (X-Forwarded-For)', 'lynx-pv-tool') . '</option>';
            echo '</select>';
            echo '<p class="description">' . esc_html__('Off by default. Turn a header on only when this site is behind that named proxy or CDN. Otherwise a visitor can send the header themselves. The first address in X-Forwarded-For is used.', 'lynx-pv-tool') . '</p>';
            echo '</td></tr>';
            self::text_row('turnstile_site_key', __('Turnstile site key', 'lynx-pv-tool'), $settings, __('Public site key from Cloudflare Turnstile. Leave empty to use the honeypot and the timing check only. Do not paste the secret here.', 'lynx-pv-tool'));
            echo '<tr><th scope="row"><label for="lynx-turnstile-secret">' . esc_html__('Turnstile secret', 'lynx-pv-tool') . '</label></th><td>';
            echo '<input id="lynx-turnstile-secret" class="regular-text" type="password" name="lynx_pv_tool_turnstile_secret_new" value="" autocomplete="new-password" />';
            $turnstile_note = Lynx_Pv_Tool_Options::turnstile_secret_is_set()
                ? __('A secret is stored. Leave this blank to keep it. It is never shown again.', 'lynx-pv-tool')
                : __('No secret is stored.', 'lynx-pv-tool');
            echo '<p class="description">' . esc_html($turnstile_note) . '</p>';
            echo '</td></tr>';
            self::text_row('map_style_url', __('Public map style URL', 'lynx-pv-tool'), $settings, __('Used only when no Ordnance Survey key is set. Leave empty for the plain canvas. Do not paste a secret key. A public style URL is sent to the browser.', 'lynx-pv-tool'));
            $tile_counts = Lynx_Pv_Tool_Tiles::month_counts();
            echo '<tr><th scope="row">' . esc_html__('Map tiles this month', 'lynx-pv-tool') . '</th><td>';
            echo '<p>' . esc_html(sprintf(__('Street map: %1$s. Aerial imagery: %2$s.', 'lynx-pv-tool'), number_format_i18n((int) $tile_counts['basemap']), number_format_i18n((int) $tile_counts['imagery']))) . '</p>';
            echo '<p class="description">' . esc_html__('Keys belong in wp-config.php as LYNX_PV_TOOL_OS_KEY and LYNX_PV_TOOL_ESRI_KEY. They are not stored here and are not sent to the browser. A signed map link can be reused by anyone until it expires, which is one hour, so these counts are the check on that. The count is flushed every 50 tiles or every few minutes, so it can be slightly behind.', 'lynx-pv-tool') . '</p>';
            echo '</td></tr>';
            self::text_row('tile_warn_basemap', __('Street map monthly warning', 'lynx-pv-tool'), $settings, __('Leave empty. When the street-map count reaches this number, this screen shows a warning. This is not a free-allowance figure.', 'lynx-pv-tool'));
            self::text_row('tile_warn_imagery', __('Aerial imagery monthly warning', 'lynx-pv-tool'), $settings, __('Leave empty. When the aerial count reaches this number, this screen shows a warning. This is not a free-allowance figure.', 'lynx-pv-tool'));
            echo '<tr><th scope="row">' . esc_html__('PVGIS cache', 'lynx-pv-tool') . '</th><td>';
            $purge = wp_nonce_url(admin_url('admin-post.php?action=lynx_pv_tool_purge_cache'), 'lynx_pv_tool_purge_cache');
            echo '<a class="button" href="' . esc_url($purge) . '">' . esc_html__('Purge PVGIS cache', 'lynx-pv-tool') . '</a>';
            echo '</td></tr>';
        }
        echo '</table>';
        submit_button(__('Save', 'lynx-pv-tool'));
        echo '</form></div>';
    }

    /**
     * @param array<string, mixed> $settings
     */
    private static function cost_banner($settings) {
        $load = wp_nonce_url(admin_url('admin-post.php?action=lynx_pv_tool_load_example_costs'), 'lynx_pv_tool_load_example_costs');
        $clear = wp_nonce_url(admin_url('admin-post.php?action=lynx_pv_tool_clear_costs'), 'lynx_pv_tool_clear_costs');
        echo '<div class="lynx-pv-tool-status lynx-pv-tool-status-info"><p>' . esc_html__('The roof rates are indicative costs and can be edited. An empty roof field falls back to the size bands. A blank field is not zero. The page and the PDF call these figures an indicative cost.', 'lynx-pv-tool') . '</p></div>';
        if (!empty($settings['costs_example']) || (isset($_GET['lynx_costs']) && $_GET['lynx_costs'] === 'example')) {
            echo '<div class="lynx-pv-tool-status lynx-pv-tool-status-warning"><p>' . esc_html__('Demonstration settings are loaded for the size bands, maintenance and the grid connection amount. Costs on the page are labelled as indicative.', 'lynx-pv-tool') . '</p></div>';
        }
        echo '<p><a class="button" href="' . esc_url($load) . '">' . esc_html__('Load demonstration settings', 'lynx-pv-tool') . '</a> ';
        echo '<a class="button" href="' . esc_url($clear) . '">' . esc_html__('Clear cost figures', 'lynx-pv-tool') . '</a></p>';
    }

    /**
     * @param array<string, mixed> $settings
     */
    private static function render_costs($settings) {
        echo '<input type="hidden" name="lynx_pv_tool_settings[costs_example]" value="' . esc_attr(!empty($settings['costs_example']) ? '1' : '0') . '" />';
        self::text_row('kwp_per_m2', __('Kilowatt-peak per square metre', 'lynx-pv-tool'), $settings, __('Starts at 0.235. Lynx design figure, N. Kennedy, Dec 2026. Used to turn a roof area into a system size when the visitor does not type kilowatt-peak. A blank save puts 0.235 back.', 'lynx-pv-tool'));
        self::text_row('export_percent', __('Exported generation, percent', 'lynx-pv-tool'), $settings, __('Starts at 10. That share of generation is exported and the rest is used on site. A blank save puts 10 back. The operating profile is stored and does not change this split.', 'lynx-pv-tool'));
        self::text_row('edge_setback_m', __('Edge setback, metres', 'lynx-pv-tool'), $settings, __('Starts at 0.5. A traced roof is inset by this distance before the area is turned into a system size. A typed area has no outline, so the page says the setback is applied at design stage. A blank save puts 0.5 back.', 'lynx-pv-tool'));
        self::checkbox_row('battery_enabled', __('Show the optional battery', 'lynx-pv-tool'), $settings, __('Off. The battery calculation stays in the plugin. Tick this to show the battery panel on the public tool. With a 10 percent export the 25 percent offer does not appear on its own.', 'lynx-pv-tool'));
        self::text_row('import_pence', __('Import price, pence per kWh', 'lynx-pv-tool'), $settings, __('Starts at 28. The visitor can change it. A blank save puts 28 back. This is not treated as 0 pence.', 'lynx-pv-tool'));
        self::text_row('export_pence', __('Export price, pence per kWh', 'lynx-pv-tool'), $settings, __('Starts at 9. Used for exported electricity unless the visitor types a different rate. A blank save puts 9 back.', 'lynx-pv-tool'));
        self::text_row('near_shade_none_factor', __('Near shading, none assumed, factor', 'lynx-pv-tool'), $settings, __('Starts at 1, which is no adjustment. Used when the visitor leaves near shading as none assumed, and when a chosen level has no factor saved. A blank save puts 1 back.', 'lynx-pv-tool'));
        self::text_row('profile_days', __('Starting operating days per week', 'lynx-pv-tool'), $settings, __('Starts at 5. Filled in when the visitor has not entered operating days.', 'lynx-pv-tool'));
        self::text_row('profile_start', __('Starting operating hour', 'lynx-pv-tool'), $settings, __('Starts at 8.', 'lynx-pv-tool'));
        self::text_row('profile_end', __('Starting closing hour', 'lynx-pv-tool'), $settings, __('Starts at 18.', 'lynx-pv-tool'));
        self::text_row('profile_weekend', __('Starting weekend use, percent', 'lynx-pv-tool'), $settings, __('Starts at 0.', 'lynx-pv-tool'));
        self::text_row('grid_connection_threshold_kwp', __('Grid connection threshold, kWp', 'lynx-pv-tool'), $settings, __('Starts at 50. A system strictly over this size can show a grid connection cost. A blank save puts 50 back.', 'lynx-pv-tool'));
        self::text_row('grid_connection_gbp', __('Grid connection cost (systems over the threshold), pounds', 'lynx-pv-tool'), $settings, __('Leave empty until Lynx sets an amount. When a system is over the threshold and this is filled, the amount is shown on its own line and included in payback and the net saving. It is not part of the installation range. An empty field is not zero.', 'lynx-pv-tool'));
        self::text_row('roof_gbp_tile_slate', __('Pitched roof tile or slate, pounds per kWp', 'lynx-pv-tool'), $settings, __('Indicative cost. Starts at 800. Used for pitched tile and pitched slate. An empty field falls back to the size bands.', 'lynx-pv-tool'));
        self::text_row('roof_gbp_trapezoidal', __('Pitched roof metal trapezoidal, pounds per kWp', 'lynx-pv-tool'), $settings, __('Indicative cost. Starts at 650. Used for pitched metal. An empty field falls back to the size bands.', 'lynx-pv-tool'));
        self::text_row('roof_gbp_standing_seam', __('Pitched roof standing seam, pounds per kWp', 'lynx-pv-tool'), $settings, __('Indicative cost. Starts at 760. Used for pitched standing seam. An empty field falls back to the size bands.', 'lynx-pv-tool'));
        self::text_row('roof_gbp_flat', __('Flat roof, pounds per kWp', 'lynx-pv-tool'), $settings, __('Indicative cost. Starts at 710. Used for every flat roof type. An empty field falls back to the size bands.', 'lynx-pv-tool'));
        self::text_row('roof_spread_percent', __('Roof price spread, percent either side', 'lynx-pv-tool'), $settings, __('Leave empty to show one figure. Type a percent, such as 10, to show a low and a high around the roof price. This is not a Lynx figure.', 'lynx-pv-tool'));
        self::text_row('self_percent', __('Self-consumption, percent', 'lynx-pv-tool'), $settings, __('Leave empty. The export percent above sets the split. This percentage is used only when that share is not available.', 'lynx-pv-tool'));
        self::text_row('inflation_percent', __('Annual price change, percent', 'lynx-pv-tool'), $settings, __('Leave empty. It is not assumed to be zero. Year-1 figures do not use it. The 25-year total stays hidden until this is set.', 'lynx-pv-tool'));
        self::text_row('om_per_kwp', __('Operation and maintenance, pounds per kWp per year', 'lynx-pv-tool'), $settings, __('Leave empty. The long-term total is net of this cost, so it stays hidden until a figure is set. It is not assumed to be zero.', 'lynx-pv-tool'));
        self::text_row('degradation_percent', __('Panel degradation, percent per year', 'lynx-pv-tool'), $settings, __('Prefilled at 0.5. That is an industry assumption for crystalline silicon, not a Lynx warranty. Year 1 is not degraded. Later years are.', 'lynx-pv-tool'));
        self::text_row('analysis_years', __('Analysis period, years', 'lynx-pv-tool'), $settings, __('Prefilled at 25. That is a common analysis period, not a Lynx warranty.', 'lynx-pv-tool'));
        $bands = array(
            'under50' => __('Capex under 50 kWp, pounds per kWp', 'lynx-pv-tool'),
            'to250' => __('Capex 50 to 250 kWp, pounds per kWp', 'lynx-pv-tool'),
            'to1000' => __('Capex 250 to 1,000 kWp, pounds per kWp', 'lynx-pv-tool'),
            'over1000' => __('Capex over 1,000 kWp, pounds per kWp', 'lynx-pv-tool'),
        );
        foreach ($bands as $id => $label) {
            echo '<tr><th scope="row">' . esc_html($label) . '</th><td>';
            echo '<label for="lynx-pv-tool-capex-' . esc_attr($id) . '-low">' . esc_html__('Low', 'lynx-pv-tool') . '</label> ';
            echo '<input class="small-text" type="text" id="lynx-pv-tool-capex-' . esc_attr($id) . '-low" name="lynx_pv_tool_settings[capex_' . esc_attr($id) . '_low]" value="' . esc_attr((string) ($settings['capex_' . $id . '_low'] ?? '')) . '" /> ';
            echo '<label for="lynx-pv-tool-capex-' . esc_attr($id) . '-high">' . esc_html__('High', 'lynx-pv-tool') . '</label> ';
            echo '<input class="small-text" type="text" id="lynx-pv-tool-capex-' . esc_attr($id) . '-high" name="lynx_pv_tool_settings[capex_' . esc_attr($id) . '_high]" value="' . esc_attr((string) ($settings['capex_' . $id . '_high'] ?? '')) . '" />';
            echo '<p class="description">' . esc_html__('Leave both empty to keep the roof rate. These bands are the fallback when a roof field is empty.', 'lynx-pv-tool') . '</p>';
            echo '</td></tr>';
        }
        self::text_row('battery_export_percent', __('Battery offer, exported energy over this percent of generation', 'lynx-pv-tool'), $settings, __('Starts at 25. Above this, the results offer a battery. At or below it, the panel stays hidden and a small Add a battery link is shown.', 'lynx-pv-tool'));
        self::text_row('battery_efficiency_percent', __('Battery round-trip efficiency, percent', 'lynx-pv-tool'), $settings, __('Starts at 90. Discharge in a day is at most the energy charged that day, multiplied by this figure. One charge and discharge a day.', 'lynx-pv-tool'));
        self::text_row('battery_gbp_per_kwh', __('Battery cost, pounds per kWh of usable capacity', 'lynx-pv-tool'), $settings, __('Starts at 100. The unit and the figure are to be confirmed by Lynx. The page shows it as an indicative cost, added to the system cost and covered by the disclaimer. It excludes VAT.', 'lynx-pv-tool'));
        self::text_row('battery_step_kwh', __('Battery size step, kWh', 'lynx-pv-tool'), $settings, __('Starts at 5. The suggested size is the average daily export, rounded to this step.', 'lynx-pv-tool'));
        self::text_row('battery_min_kwh', __('Smallest suggested battery, kWh', 'lynx-pv-tool'), $settings, __('Starts at 5.', 'lynx-pv-tool'));
        self::text_row('battery_cap_kwh', __('Largest suggested battery, kWh', 'lynx-pv-tool'), $settings, __('Starts at 200. The suggestion is not above this. A visitor can still type a size up to this cap.', 'lynx-pv-tool'));
        self::textarea_row('figures_note_short', __('Short note beside cost and payback', 'lynx-pv-tool'), $settings, __('Shown next to the cost and payback figures. A blank save puts the shipped wording back.', 'lynx-pv-tool'));
        self::textarea_row('figures_note', __('What these figures mean', 'lynx-pv-tool'), $settings, __('Shown in full beside the assumptions and in the PDF, on the cost page and in the footer. A blank save puts the shipped wording back.', 'lynx-pv-tool'));
        self::text_row('carbon_kg_per_kwh', __('Grid electricity factor, kg CO2e per kWh', 'lynx-pv-tool'), $settings, __('Shipped as 0.177, the DESNZ 2025 factor for UK electricity generated. It uses 2023 grid data. Edit it if a later publication replaces it. The report shows tonnes in year 1 and over the analysis period. No tree or car equivalent is shown.', 'lynx-pv-tool'));
        self::text_row('carbon_year', __('Factor publication year', 'lynx-pv-tool'), $settings, __('2025. Shown with the factor in the report.', 'lynx-pv-tool'));
        self::text_row('carbon_source', __('Factor source', 'lynx-pv-tool'), $settings, __('Shown in the report next to the tonnes. The shipped text names the DESNZ 2025 set.', 'lynx-pv-tool'));
        self::text_row('checked_cost', __('Indicative cost, last checked', 'lynx-pv-tool'), $settings, __('Leave empty. The results and the PDF show nothing for this date until one is saved.', 'lynx-pv-tool'));
        self::text_row('checked_rates', __('Import and export rates, last checked', 'lynx-pv-tool'), $settings, __('Leave empty. The results and the PDF show nothing for this date until one is saved.', 'lynx-pv-tool'));
        self::text_row('checked_carbon', __('Grid carbon factor, last checked', 'lynx-pv-tool'), $settings, __('Leave empty. The results and the PDF show nothing for this date until one is saved.', 'lynx-pv-tool'));
        self::text_row('checked_pvgis', __('PVGIS yield, last checked', 'lynx-pv-tool'), $settings, __('Leave empty. The results and the PDF show nothing for this date until one is saved.', 'lynx-pv-tool'));
        self::text_row('checked_battery', __('Battery price, last checked', 'lynx-pv-tool'), $settings, __('Leave empty. The results and the PDF show nothing for this date until one is saved.', 'lynx-pv-tool'));
        $journey = array(
            'survey' => __('Site survey', 'lynx-pv-tool'),
            'structure' => __('Structural assessment', 'lynx-pv-tool'),
            'halfhourly' => __('Half-hourly data analysis', 'lynx-pv-tool'),
            'proposal' => __('Proposal', 'lynx-pv-tool'),
            'grid' => __('Grid (DNO) application', 'lynx-pv-tool'),
            'install' => __('Installation and commissioning', 'lynx-pv-tool'),
        );
        foreach ($journey as $id => $label) {
            self::text_row('journey_timing_' . $id, sprintf(__('%s, timing', 'lynx-pv-tool'), $label), $settings, __('Leave empty. The step is shown with no timing.', 'lynx-pv-tool'));
            self::textarea_row('journey_sentence_' . $id, sprintf(__('%s, sentence', 'lynx-pv-tool'), $label), $settings, __('Shown after the results. A blank save puts the shipped sentence back. Do not put a duration in this box.', 'lynx-pv-tool'));
        }
    }

    /**
     * @param array<string, mixed> $settings
     */
    private static function textarea_row($key, $label, $settings, $help) {
        $id = 'lynx-pv-tool-' . $key;
        echo '<tr><th scope="row"><label for="' . esc_attr($id) . '">' . esc_html($label) . '</label></th><td>';
        echo '<textarea class="large-text" rows="5" id="' . esc_attr($id) . '" name="lynx_pv_tool_settings[' . esc_attr($key) . ']">' . esc_textarea((string) ($settings[$key] ?? '')) . '</textarea>';
        if ($help !== '') {
            echo '<p class="description">' . esc_html($help) . '</p>';
        }
        echo '</td></tr>';
    }

    /**
     * @param array<string, mixed> $settings
     */
    private static function text_row($key, $label, $settings, $help) {
        $id = 'lynx-pv-tool-' . $key;
        echo '<tr><th scope="row"><label for="' . esc_attr($id) . '">' . esc_html($label) . '</label></th><td>';
        echo '<input class="regular-text" type="text" id="' . esc_attr($id) . '" name="lynx_pv_tool_settings[' . esc_attr($key) . ']" value="' . esc_attr((string) ($settings[$key] ?? '')) . '" />';
        if ($help !== '') {
            echo '<p class="description">' . esc_html($help) . '</p>';
        }
        echo '</td></tr>';
    }

    /**
     * @param array<string, mixed> $settings
     */
    private static function checkbox_row($key, $label, $settings, $help) {
        echo '<tr><th scope="row">' . esc_html($label) . '</th><td>';
        echo '<input type="hidden" name="lynx_pv_tool_settings[' . esc_attr($key) . ']" value="0" />';
        echo '<label><input type="checkbox" name="lynx_pv_tool_settings[' . esc_attr($key) . ']" value="1"' . checked(!empty($settings[$key]), true, false) . ' /> ';
        echo esc_html($label) . '</label>';
        if ($help !== '') {
            echo '<p class="description">' . esc_html($help) . '</p>';
        }
        echo '</td></tr>';
    }
}
