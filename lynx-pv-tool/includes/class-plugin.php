<?php
/**
 * Activation, capabilities, cron and page guards.
 *
 * @package LynxPvTool
 */

if (!defined('ABSPATH')) {
    exit;
}

class Lynx_Pv_Tool_Plugin {
    public static function boot() {
        add_action('init', array(self::class, 'init'));
        add_action('admin_init', array(self::class, 'ensure_cap'));
        add_action('lynx_pv_tool_purge_leads', array('Lynx_Pv_Tool_Leads_Store', 'purge_expired'));
        Lynx_Pv_Tool_Assets::register();
        Lynx_Pv_Tool_Shortcode::register();
        Lynx_Pv_Tool_Block::register();
        Lynx_Pv_Tool_Rest::register();
        Lynx_Pv_Tool_Settings::register();
        Lynx_Pv_Tool_Assumptions_Editor::register();
        Lynx_Pv_Tool_Leads_List::register();
        Lynx_Pv_Tool_Exporter::register();
        self::maybe_upgrade();
    }

    public static function init() {
        load_plugin_textdomain('lynx-pv-tool', false, dirname(plugin_basename(LYNX_PV_TOOL_FILE)) . '/languages');
        add_action('wp_head', array(self::class, 'font_preload'), 2);
        add_action('wp_head', array(self::class, 'json_ld'), 20);
        add_filter('wp_headers', array(self::class, 'frame_header'));
        add_filter('wp_robots', array(self::class, 'robots'));
    }

    public static function activate() {
        self::install_tables();
        update_option('lynx_pv_tool_db_version', LYNX_PV_TOOL_DB_VERSION);
        self::ensure_cap();
        if (get_option('lynx_pv_tool_settings', '__missing__') === '__missing__') {
            add_option('lynx_pv_tool_settings', Lynx_Pv_Tool_Options::defaults(), '', false);
        }
        if (!wp_next_scheduled('lynx_pv_tool_purge_leads')) {
            wp_schedule_event(time() + HOUR_IN_SECONDS, 'daily', 'lynx_pv_tool_purge_leads');
        }
    }

    public static function deactivate() {
        wp_clear_scheduled_hook('lynx_pv_tool_purge_leads');
    }

    public static function maybe_upgrade() {
        $installed = get_option('lynx_pv_tool_db_version');
        if ($installed !== LYNX_PV_TOOL_DB_VERSION) {
            self::install_tables();
            $settings = get_option('lynx_pv_tool_settings', array());
            if (is_array($settings)) {
                update_option('lynx_pv_tool_settings', self::ship_confirmed_defaults($settings));
            }
            update_option('lynx_pv_tool_db_version', LYNX_PV_TOOL_DB_VERSION);
        }
    }

    /**
     * @param array<string, mixed> $settings
     * @return array<string, mixed>
     */
    public static function ship_confirmed_defaults($settings) {
        if (trim((string) ($settings['carbon_kg_per_kwh'] ?? '')) === '') {
            $settings['carbon_kg_per_kwh'] = Lynx_Pv_Tool_Economics::CARBON_FACTOR;
            $settings['carbon_year'] = Lynx_Pv_Tool_Economics::CARBON_YEAR;
            $settings['carbon_source'] = Lynx_Pv_Tool_Economics::CARBON_SOURCE;
            $settings['show_carbon'] = 1;
        }
        if (trim((string) ($settings['retention_days'] ?? '')) === '') {
            $settings['retention_days'] = 'indefinite';
        }
        if (($settings['indicative_roof_rates'] ?? '') !== '1') {
            $rates = array(
                'roof_gbp_tile_slate' => Lynx_Pv_Tool_Economics::ROOF_TILE,
                'roof_gbp_trapezoidal' => Lynx_Pv_Tool_Economics::ROOF_TRAPEZOIDAL,
                'roof_gbp_standing_seam' => Lynx_Pv_Tool_Economics::ROOF_STANDING,
                'roof_gbp_flat' => Lynx_Pv_Tool_Economics::ROOF_FLAT,
            );
            foreach ($rates as $key => $value) {
                if (trim((string) ($settings[$key] ?? '')) === '') {
                    $settings[$key] = $value;
                }
            }
            $settings['indicative_roof_rates'] = '1';
        }
        return $settings;
    }

    public static function install_tables() {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $charset = $wpdb->get_charset_collate();
        $leads = $wpdb->prefix . 'lynx_pv_tool_leads';
        $cache = $wpdb->prefix . 'lynx_pv_tool_cache';
        $rate = $wpdb->prefix . 'lynx_pv_tool_rate';
        $sql_leads = "CREATE TABLE {$leads} (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  ref varchar(32) NOT NULL DEFAULT '',
  created_at datetime NOT NULL,
  nonce_b64 varchar(64) NOT NULL DEFAULT '',
  ciphertext longtext NOT NULL,
  marketing_opt_in tinyint(1) NOT NULL DEFAULT 0,
  nzc_referral_opt_in tinyint(1) NOT NULL DEFAULT 0,
  consent_wording_hash varchar(64) NOT NULL DEFAULT '',
  privacy_notice_version varchar(64) NOT NULL DEFAULT '',
  erased tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY  (id),
  UNIQUE KEY ref (ref),
  KEY created_at (created_at)
) {$charset};";
        $sql_cache = "CREATE TABLE {$cache} (
  cache_key varchar(191) NOT NULL DEFAULT '',
  body longtext NOT NULL,
  expires_at datetime NOT NULL,
  PRIMARY KEY  (cache_key),
  KEY expires_at (expires_at)
) {$charset};";
        $sql_rate = "CREATE TABLE {$rate} (
  bucket_key varchar(64) NOT NULL DEFAULT '',
  hit_count bigint(20) unsigned NOT NULL DEFAULT 0,
  window_start bigint(20) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY  (bucket_key)
) {$charset};";
        dbDelta($sql_leads);
        dbDelta($sql_cache);
        dbDelta($sql_rate);
    }

    /**
     * @return string[]
     */
    public static function tables_to_drop($delete_leads) {
        $tables = array('lynx_pv_tool_cache', 'lynx_pv_tool_rate');
        if ($delete_leads) {
            $tables[] = 'lynx_pv_tool_leads';
        }
        return $tables;
    }

    public static function ensure_cap() {
        $role = get_role('administrator');
        if ($role && !$role->has_cap('lynx_pv_tool_manage')) {
            $role->add_cap('lynx_pv_tool_manage');
        }
    }

    public static function https_ok() {
        $host = (string) wp_parse_url(home_url(), PHP_URL_HOST);
        return self::https_decision(is_ssl(), wp_get_environment_type(), $host);
    }

    public static function https_decision($is_ssl, $environment, $host) {
        if ($is_ssl) {
            return true;
        }
        if (in_array($environment, array('local', 'development'), true)) {
            return true;
        }
        return in_array($host, array('localhost', '127.0.0.1', '::1'), true);
    }

    public static function is_builder() {
        if (isset($_GET['et_fb']) && (string) wp_unslash($_GET['et_fb']) === '1') {
            return true;
        }
        if (function_exists('et_core_is_fb_enabled') && et_core_is_fb_enabled()) {
            return true;
        }
        return false;
    }

    public static function content_has_tool($content) {
        if (!is_string($content) || $content === '') {
            return false;
        }
        if (function_exists('has_shortcode') && has_shortcode($content, 'lynx_pv_tool')) {
            return true;
        }
        return strpos($content, '[lynx_pv_tool') !== false || strpos($content, 'wp:lynx-pv-tool/tool') !== false;
    }

    public static function page_has_tool() {
        if (!is_singular()) {
            return false;
        }
        $post = get_post();
        if (!$post) {
            return false;
        }
        if (self::content_has_tool($post->post_content)) {
            return true;
        }
        $meta = get_post_meta($post->ID);
        if (!is_array($meta)) {
            return false;
        }
        foreach ($meta as $key => $values) {
            if (!is_string($key) || strpos($key, '_edit') === 0) {
                continue;
            }
            foreach ((array) $values as $value) {
                if (is_string($value) && strlen($value) < 500000 && self::content_has_tool($value)) {
                    return true;
                }
            }
        }
        return false;
    }

    public static function should_enqueue() {
        if (is_admin() || self::is_builder()) {
            return (bool) apply_filters('lynx_pv_tool_should_enqueue', false);
        }
        $detected = self::page_has_tool();
        return (bool) apply_filters('lynx_pv_tool_should_enqueue', $detected);
    }

    public static function font_preload() {
        if (!self::should_enqueue()) {
            return;
        }
        $href = LYNX_PV_TOOL_URL . 'assets/fonts/comfortaa/comfortaa-600.woff2';
        echo '<link rel="preload" href="' . esc_url($href) . '" as="font" type="font/woff2" crossorigin />' . "\n";
    }

    public static function json_ld() {
        if (!self::should_enqueue()) {
            return;
        }
        $settings = Lynx_Pv_Tool_Options::get();
        if (empty($settings['output_jsonld'])) {
            return;
        }
        $title = trim((string) $settings['tool_title']);
        if ($title === '') {
            $title = Lynx_Pv_Tool_Content::text('toolName');
        }
        $data = array(
            '@context' => 'https://schema.org',
            '@type' => 'WebApplication',
            'name' => $title,
            'applicationCategory' => 'BusinessApplication',
            'provider' => array(
                '@type' => 'Organization',
                'name' => 'Lynx Sustainable Solutions',
            ),
        );
        echo '<script type="application/ld+json">' . wp_json_encode($data) . '</script>' . "\n";
    }

    /**
     * @param array<string, string> $headers
     * @return array<string, string>
     */
    public static function frame_header($headers) {
        if (self::should_enqueue()) {
            $headers['X-Frame-Options'] = 'SAMEORIGIN';
        }
        return $headers;
    }

    /**
     * @param array<string, bool> $robots
     * @return array<string, bool>
     */
    public static function robots($robots) {
        if (!self::should_enqueue()) {
            return $robots;
        }
        $env = wp_get_environment_type();
        if (in_array($env, array('local', 'development', 'staging'), true)) {
            $robots['noindex'] = true;
            $robots['nofollow'] = true;
        }
        return $robots;
    }
}
