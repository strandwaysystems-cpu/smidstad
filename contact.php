<?php
// Contact form handler. Emails each message to the Smidstad mailbox and keeps a
// copy outside the web folder, so a message is never lost if an email goes missing.
declare(strict_types=1);

const INBOX = 'hello@smidstad.com';
const MAX_PER_HOUR = 30; // Hostinger allows 100 of these emails a day
const TYPES = [
    'mockup' => '$29 promo mockup',
    'starter' => 'Starter Site',
    'pro' => 'Pro Site',
    'brand-engine' => 'Brand + Content Engine',
    'retainer' => 'Monthly content retainer',
    'other' => 'Not sure yet',
];

function field(string $key, int $max): string
{
    $v = $_POST[$key] ?? '';
    return is_string($v) ? mb_substr(trim(mb_scrub($v, 'UTF-8')), 0, $max, 'UTF-8') : '';
}

function done(): never
{
    header('Location: /thanks/', true, 303);
    exit;
}

function problem(int $status, string $title, string $text, string $message = ''): never
{
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    $copy = $message === '' ? '' : '<p>Here is what you wrote, so you can copy it:</p><pre>' . htmlspecialchars($message, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '</pre>';
    echo <<<HTML
    <!DOCTYPE html>
    <html lang="en">
    <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex">
    <title>$title | Smidstad</title>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg">
    <link href="https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&display=swap" rel="stylesheet">
    <link href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600&display=swap" rel="stylesheet">
    <style>
    *{box-sizing:border-box;margin:0}
    body{background:#161614;color:#f6f4ef;font:17px/1.6 'General Sans',system-ui,sans-serif;min-height:100vh;display:flex;flex-direction:column;justify-content:center;padding:3rem 1.5rem}
    main{max-width:44rem;margin:0 auto;width:100%}
    h1{font:600 clamp(2.5rem,6vw,4.5rem)/1 'Clash Display',sans-serif;letter-spacing:-.035em;margin-bottom:1.5rem}
    p{margin-bottom:1.5rem;color:rgba(246,244,239,.75)}
    a{color:#ccf24d}
    pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;background:rgba(246,244,239,.07);border-radius:14px;padding:1.25rem;margin-bottom:1.5rem}
    </style>
    </head>
    <body><main><h1>$title</h1><p>$text</p>$copy<p><a href="/#contact">Back to the form</a></p></main></body>
    </html>
    HTML;
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Location: /#contact', true, 303);
    exit;
}

// People never see this field. Bots fill it in.
if (field('website', 200) !== '') {
    done();
}

$name = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', field('name', 120));
$email = field('email', 200);
$message = field('message', 5000);
$type = TYPES[field('project_type', 40)] ?? 'Not chosen';

if ($name === '' || $message === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    problem(422, 'Something is missing.', 'Please add your name, a working email address and a short message.', $message);
}

$mailto = '<a href="mailto:' . INBOX . '">' . INBOX . '</a>';
$failText = "We couldn't send your message just now. Please email $mailto instead.";

// Keep a copy, one JSON line per message, in the folder above the web folder.
$dir = dirname(__DIR__) . '/form-inquiries';
$saved = false;
$recent = 0;
if (is_dir($dir) || @mkdir($dir, 0700)) {
    $file = @fopen("$dir/inquiries.jsonl", 'c+');
    if ($file && flock($file, LOCK_EX)) {
        while (($line = fgets($file)) !== false) {
            if ((json_decode($line, true)['time'] ?? 0) > time() - 3600) {
                $recent++;
            }
        }
        if ($recent < MAX_PER_HOUR) {
            $row = json_encode(['time' => time(), 'name' => $name, 'email' => $email, 'type' => $type, 'message' => $message], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
            $saved = fwrite($file, $row . "\n") !== false;
        }
        fclose($file);
        @chmod("$dir/inquiries.jsonl", 0600);
    }
}
if ($recent >= MAX_PER_HOUR) {
    problem(429, "That didn't send.", $failText, $message);
}
if (!$saved) {
    error_log('contact.php: could not save a copy of an inquiry');
}

$sent = mail(
    INBOX,
    mb_encode_mimeheader("New project inquiry from $name", 'UTF-8', 'B', "\r\n"),
    chunk_split(base64_encode("Name: $name\nEmail: $email\nInterested in: $type\n\n$message\n\nReply to this email to answer $name.")),
    [
        'From' => 'Smidstad website <' . INBOX . '>',
        'Reply-To' => $email,
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => 'base64',
    ],
    '-f' . INBOX
);

if (!$sent) {
    error_log('contact.php: mail() refused an inquiry');
    problem(500, "That didn't send.", $failText, $message);
}
done();
