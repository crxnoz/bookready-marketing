<?php
// The page as plain Markdown, for AI agents that ask for it (Accept: text/markdown).
// .htaccess sends those requests here; a browser never does. It reads the page's own
// index.html on every request, so there are no copies that can go out of date.
//   Try it: curl -H "Accept: text/markdown" https://bkrdy.com/pricing/
// Test:     node content/blog-tools/md-check.mjs

const SITE = 'https://bkrdy.com';
const SKIP = ['script', 'style', 'svg', 'noscript', 'template', 'img', 'picture', 'video', 'audio', 'iframe', 'canvas', 'button', 'select', 'input', 'textarea', 'form'];
const BLOCK = ['address', 'article', 'aside', 'blockquote', 'dd', 'details', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'summary', 'table', 'ul'];

function gone(string $why = 'Not found'): void
{
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    exit($why . "\n");
}

$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));
if (!preg_match('#^/(?:[a-z0-9][a-z0-9_-]*/?)*$#i', $path) || preg_match('#^/(content|docs)(/|$)#i', $path)) gone();
$file = realpath(__DIR__ . '/' . trim($path, '/') . '/index.html');
if ($file === false || strpos($file, realpath(__DIR__) . DIRECTORY_SEPARATOR) !== 0) gone();
// No DOM on this server: the normal page is better than an error.
if (!class_exists('DOMDocument')) {
    header('Content-Type: text/html; charset=utf-8');
    readfile($file);
    exit;
}

$doc = new DOMDocument();
libxml_use_internal_errors(true);
$doc->loadHTML('<?xml encoding="utf-8"?>' . file_get_contents($file), LIBXML_NONET);
$main = $doc->getElementsByTagName('main')->item(0);
if (!$main) gone();

function skipped(DOMNode $n): bool
{
    return $n instanceof DOMElement
        && (in_array($n->tagName, SKIP, true) || $n->hasAttribute('hidden') || $n->getAttribute('aria-hidden') === 'true');
}

function hasBlock(DOMNode $n): bool
{
    foreach ($n->childNodes as $c) {
        if (!$c instanceof DOMElement || skipped($c)) continue;
        if (in_array($c->tagName, BLOCK, true) || hasBlock($c)) return true;
    }
    return false;
}

function url(string $href): string
{
    if (strpos($href, '/') === 0) return SITE . $href;
    return preg_match('#^(https?:|mailto:)#', $href) ? $href : '';
}

function hasClass(DOMElement $e, string $c): bool
{
    return in_array($c, preg_split('/\s+/', $e->getAttribute('class')), true);
}

// What the page says with a picture or a switch, in words: a tick or a dash has its
// meaning in aria-label, and a price has its monthly and yearly figure in data-*.
function spoken(DOMElement $e): string
{
    $m = $e->getAttribute('data-monthly');
    $y = $e->getAttribute('data-yearly');
    if ($y !== '' && preg_match('/^\$/', $m)) return "$y (billed yearly) or $m (billed monthly)";
    if (in_array($e->tagName, ['span', 'i', 'b'], true) && trim($e->textContent) === '') return $e->getAttribute('aria-label');
    return '';
}

function squeeze(string $s): string
{
    return trim(preg_replace('/\s+/u', ' ', $s));
}

// Text with its links and bold. Two labels side by side in the design ("Nails" "$41")
// have no space between them in the code, so one is added.
function inline(DOMNode $n, bool $links = true): string
{
    $out = '';
    $prev = null;
    foreach ($n->childNodes as $c) {
        if ($c instanceof DOMText) {
            $out .= $c->nodeValue;
            $prev = trim($c->nodeValue) === '' && $c->nodeValue === '' ? $prev : $c;
            continue;
        }
        if (!$c instanceof DOMElement || skipped($c)) continue;
        if ($c->tagName === 'br') { $out .= ' '; $prev = $c; continue; }
        $t = spoken($c);
        if ($t === '') $t = inline($c, $links && $c->tagName !== 'a');
        if (squeeze($t) === '') continue;
        if ($prev instanceof DOMElement && !preg_match('/^\s*[.,;:?!)]/u', $t)) $out .= ' ';
        elseif ($prev instanceof DOMText && preg_match('/[\p{L}\p{N}+]$/u', $out) && preg_match('/^[\p{Lu}$]/u', $t)) $out .= ' ';
        if ($c->tagName === 'a' && $links && ($u = url($c->getAttribute('href'))) !== '') $t = '[' . squeeze($t) . '](' . $u . ')';
        elseif ($c->tagName === 'strong') $t = '**' . squeeze($t) . '**';
        elseif ($c->tagName === 'code') $t = '`' . squeeze($t) . '`';
        $out .= $t;
        $prev = $c;
    }
    return $out;
}

function table(DOMElement $t): string
{
    $rows = [];
    foreach ($t->getElementsByTagName('tr') as $tr) {
        $cells = [];
        foreach ($tr->childNodes as $c) {
            if ($c instanceof DOMElement && in_array($c->tagName, ['td', 'th'], true)) $cells[] = str_replace('|', '\\|', squeeze(inline($c)));
        }
        if ($cells) $rows[] = $cells;
    }
    if (!$rows) return '';
    $w = max(array_map('count', $rows));
    $line = fn (array $r) => '| ' . implode(' | ', array_pad($r, $w, '')) . ' |';
    return implode("\n", array_merge([$line($rows[0]), '|' . str_repeat(' --- |', $w)], array_map($line, array_slice($rows, 1))));
}

/** @return string[] one string per block */
function blocks(DOMNode $n, string $link = ''): array
{
    $out = [];
    $loose = [];
    $flush = function () use (&$out, &$loose, &$link) {
        if (!$loose) return;
        $p = new DOMDocument();
        $box = $p->createElement('div');
        foreach ($loose as $l) $box->appendChild($p->importNode($l, true));
        $loose = [];
        $t = squeeze(inline($box));
        if ($t === '') return;
        if ($link !== '' && strpos($t, '](') === false) { $t = "[$t]($link)"; $link = ''; }
        $out[] = $t;
    };
    foreach ($n->childNodes as $c) {
        if ($c instanceof DOMText) { $loose[] = $c; continue; }
        if (!$c instanceof DOMElement || skipped($c)) continue;
        $tag = $c->tagName;
        if (!in_array($tag, BLOCK, true) && !hasBlock($c)) { $loose[] = $c; continue; }
        $flush();
        if (preg_match('/^h([1-6])$/', $tag, $m)) {
            $t = squeeze(inline($c, $link === ''));
            if ($t === '') continue;
            if ($link !== '') { $t = "[$t]($link)"; $link = ''; }
            $out[] = str_repeat('#', (int) $m[1]) . ' ' . $t;
        } elseif ($tag === 'ul' || $tag === 'ol') {
            $items = [];
            $i = 0;
            foreach ($c->childNodes as $li) {
                if (!$li instanceof DOMElement || skipped($li)) continue;
                $parts = hasBlock($li) ? blocks($li) : [squeeze(inline($li))];
                $parts = array_values(array_filter($parts, fn ($p) => $p !== ''));
                if (!$parts) continue;
                if (hasClass($li, 'is-no')) $parts[0] = 'Not included: ' . $parts[0];
                $items[] = ($tag === 'ol' ? ++$i . '. ' : '- ') . str_replace("\n", "\n  ", implode("\n", $parts));
            }
            if ($items) $out[] = implode("\n", $items);
        } elseif ($tag === 'table') {
            if (($t = table($c)) !== '') $out[] = $t;
        } elseif ($tag === 'pre' || hasClass($c, 'bq-copy__t')) {
            $out[] = "```\n" . trim($c->textContent) . "\n```";
        } elseif ($tag === 'hr') {
            continue;
        } elseif ($tag === 'summary' || $tag === 'dt') {
            if (($t = squeeze(inline($c))) !== '') $out[] = '**' . $t . '**';
        } elseif ($tag === 'a') {
            array_push($out, ...blocks($c, url($c->getAttribute('href'))));
        } elseif ($tag === 'blockquote') {
            foreach (blocks($c) as $b) $out[] = '> ' . str_replace("\n", "\n> ", $b);
        } elseif (hasBlock($c)) {
            array_push($out, ...blocks($c, $link));
            $link = '';
        } else {
            $loose[] = $c;
            $flush();
        }
    }
    $flush();
    return $out;
}

$t = $doc->getElementsByTagName('title')->item(0);
$title = $t ? squeeze($t->textContent) : '';
$about = '';
foreach ($doc->getElementsByTagName('meta') as $m) if ($m->getAttribute('name') === 'description') $about = squeeze($m->getAttribute('content'));
$clean = $path === '/' ? '/' : '/' . trim($path, '/') . '/';
$quote = fn (string $s) => '"' . str_replace(['\\', '"'], ['\\\\', '\\"'], $s) . '"';

header('Content-Type: text/markdown; charset=utf-8');
header('Vary: Accept');
// Never kept by the host's cache: the same address must stay the normal page for people.
header('Cache-Control: private, no-store');
header('Link: <' . SITE . $clean . '>; rel="canonical"', false);
echo "---\ntitle: {$quote($title)}\ndescription: {$quote($about)}\nurl: " . SITE . $clean . "\n---\n\n"
    . implode("\n\n", blocks($main)) . "\n\nAll of BKRDY for AI assistants: " . SITE . "/llms.txt\n";
