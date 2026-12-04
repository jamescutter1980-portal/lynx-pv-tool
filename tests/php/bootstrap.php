<?php

define('ABSPATH', __DIR__ . '/');
define('LYNX_PV_TOOL_VERSION', '0.1.0');
define('LYNX_PV_TOOL_DIR', dirname(__DIR__, 2) . '/lynx-pv-tool/');
define('LYNX_PV_TOOL_URL', 'https://example.test/wp-content/plugins/lynx-pv-tool/');

$files = array(
    'includes/class-content.php',
    'includes/class-options.php',
    'includes/class-economics.php',
    'includes/class-schema.php',
    'includes/class-rate-limiter.php',
    'includes/class-cache.php',
    'includes/leads/class-encryption.php',
    'includes/rest/class-public-config.php',
    'includes/crm/class-adapter.php',
    'includes/crm/class-webhook.php',
    'includes/class-plugin.php',
);

foreach ($files as $file) {
    require LYNX_PV_TOOL_DIR . $file;
}
