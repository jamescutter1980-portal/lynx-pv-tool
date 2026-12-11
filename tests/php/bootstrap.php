<?php

if (!function_exists('get_option')) {
    function get_option($key, $default = false) {
        if (isset($GLOBALS['lynx_test_options']) && is_array($GLOBALS['lynx_test_options']) && array_key_exists($key, $GLOBALS['lynx_test_options'])) {
            return $GLOBALS['lynx_test_options'][$key];
        }
        return $default;
    }
}
if (!function_exists('sanitize_text_field')) {
    function sanitize_text_field($value) {
        return trim(strip_tags((string) $value));
    }
}
if (!function_exists('sanitize_textarea_field')) {
    function sanitize_textarea_field($value) {
        return trim(strip_tags((string) $value));
    }
}

define('ABSPATH', __DIR__ . '/');
define('LYNX_PV_TOOL_VERSION', '0.7.1');

if (!function_exists('rest_url')) {
    function rest_url($path = '') {
        $path = ltrim((string) $path, '/');
        if (!empty($GLOBALS['lynx_plain_permalinks'])) {
            return 'https://example.test/?rest_route=/' . $path;
        }
        return 'https://example.test/wp-json/' . $path;
    }
}
define('LYNX_PV_TOOL_DIR', dirname(__DIR__, 2) . '/lynx-pv-tool/');
define('LYNX_PV_TOOL_URL', 'https://example.test/wp-content/plugins/lynx-pv-tool/');

$files = array(
    'includes/class-content.php',
    'includes/class-options.php',
    'includes/class-economics.php',
    'includes/class-turnstile.php',
    'includes/class-demo.php',
    'includes/class-quote.php',
    'includes/class-schema.php',
    'includes/class-rate-limiter.php',
    'includes/class-tiles.php',
    'includes/class-cache.php',
    'includes/leads/class-encryption.php',
    'includes/rest/class-public-config.php',
    'includes/rest/class-rest.php',
    'includes/admin/class-leads-list.php',
    'includes/crm/class-adapter.php',
    'includes/crm/class-webhook.php',
    'includes/class-plugin.php',
);

foreach ($files as $file) {
    require LYNX_PV_TOOL_DIR . $file;
}
