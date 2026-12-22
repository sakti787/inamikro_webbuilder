<?php

namespace App\Services;

use Dom\Element;
use Dom\HTMLDocument;

class SiteHtmlSanitizer
{
    /**
     * Canonical client script matching public/studio-assets/templates.js byte-for-byte.
     */
    public const string CLIENT_JS = <<<'JS'

(function(){
  var body=document.body;
  function one(s,r){return (r||document).querySelector(s);}
  function all(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));}

  function jamInfo(txt){
    if(!txt) return null;
    var t=String(txt).toLowerCase(), nums=[], cur='';
    for(var i=0;i<t.length;i++){
      var c=t.charAt(i);
      if(c>='0'&&c<='9'){cur+=c;}
      else if(cur){nums.push(Number(cur));cur='';}
    }
    if(cur) nums.push(Number(cur));
    if(nums.length<4) return null;
    var from=nums[0]*60+nums[1], to=nums[2]*60+nums[3];
    if(!from && !to) return null;
    var now=new Date(), d=now.getDay(), mins=now.getHours()*60+now.getMinutes();
    var map={ahad:0,minggu:0,senin:1,selasa:2,rabu:3,kamis:4,jumat:5,sabtu:6};
    var picked=[];
    Object.keys(map).forEach(function(k){ if(t.indexOf(k)>=0 && picked.indexOf(map[k])<0) picked.push(map[k]); });
    if(!picked.length) picked=[0,1,2,3,4,5,6];
    if(to<=from) to+=1440;
    if(mins<from) mins+=1440;
    return {open: picked.indexOf(d)>=0 && mins>=from && mins<to};
  }
  var info=jamInfo(body.getAttribute('data-jam'));
  all('[data-status]').forEach(function(el){
    if(!info){ el.hidden=true; return; }
    el.hidden=false;
    el.className='sbadge '+(info.open?'is-open':'is-closed');
    el.textContent=info.open?'● Buka sekarang':'● Tutup';
  });

  all('[data-cari]').forEach(function(inp){
    inp.addEventListener('input',function(){
      var v=inp.value.toLowerCase().trim(), any=false;
      all('[data-prod]').forEach(function(el){
        var ok=!v || (el.getAttribute('data-nama')||'').toLowerCase().indexOf(v)>=0;
        el.style.display=ok?'':'none';
        if(ok) any=true;
      });
      var empty=one('[data-cari-empty]');
      if(empty) empty.hidden=!(v && !any);
    });
  });

  var lb=null;
  function closeLb(){
    if(lb) lb.hidden=true;
    document.documentElement.style.overflow='';
  }
  function openLb(src){
    if(!lb){
      lb=document.createElement('div');
      lb.className='lb'; lb.hidden=true;
      lb.innerHTML='<button class="lb-close" type="button" aria-label="Tutup foto">×</button><img class="lb-img" alt="Foto produk">';
      document.body.appendChild(lb);
      lb.addEventListener('click',function(e){
        if(e.target===lb || (e.target.className||'').indexOf('lb-close')>=0) closeLb();
      });
    }
    one('.lb-img',lb).src=src;
    lb.hidden=false;
    document.documentElement.style.overflow='hidden';
  }
  document.addEventListener('click',function(e){
    var im=e.target && e.target.closest ? e.target.closest('img[data-zoom]') : null;
    if(im && im.src) openLb(im.src);
    var a=e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if(!a) return;
    var href=a.getAttribute('href')||'';
    if(href==='#'){
      e.preventDefault();
      window.scrollTo({top:0,behavior:'smooth'});
      return;
    }
    var id=href.slice(1);
    var target=id ? document.getElementById(id) : null;
    if(target){
      e.preventDefault();
      target.scrollIntoView({behavior:'smooth',block:'start'});
    } else if(/^(top|beranda|home)$/i.test(id)){
      e.preventDefault();
      window.scrollTo({top:0,behavior:'smooth'});
    }
  });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') closeLb(); });

  function note(msg){
    var t=one('[data-toast]');
    if(!t){ t=document.createElement('div'); t.className='site-toast'; t.setAttribute('data-toast',''); document.body.appendChild(t); }
    t.textContent=msg; t.className='site-toast show';
    clearTimeout(t._t); t._t=setTimeout(function(){ t.className='site-toast'; },2200);
  }
  all('[data-share]').forEach(function(b){
    b.addEventListener('click',function(){
      var url=b.getAttribute('data-url')||location.href;
      var text=body.getAttribute('data-share-text')||'';
      if(navigator.share){
        navigator.share({title:document.title,text:text,url:url}).catch(function(){});
      } else if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(url).then(function(){ note('Tautan disalin · '+url); },function(){ note(url); });
      } else {
        note(url);
      }
    });
  });
})();

JS;

    /**
     * Elements completely stripped from uploaded HTML before appending canonical CLIENT_JS.
     *
     * @var array<int, string>
     */
    private const array BLOCKED_TAGS = [
        'script',
        'iframe',
        'object',
        'embed',
        'base',
        'template',
        'applet',
        'frame',
        'frameset',
        'animate',
        'set',
        'animateMotion',
        'animateTransform',
        'foreignObject',
    ];

    /**
     * Official external hosts allowed in published microsite anchor (`<a>`) links.
     *
     * @var array<int, string>
     */
    private const array ALLOWED_EXTERNAL_LINK_HOSTS = [
        'wa.me',
        'api.whatsapp.com',
        'google.com',
        'www.google.com',
        'maps.google.com',
        'maps.app.goo.gl',
        'instagram.com',
        'www.instagram.com',
        'm.instagram.com',
        'tiktok.com',
        'www.tiktok.com',
        'm.tiktok.com',
        'vm.tiktok.com',
        'vt.tiktok.com',
        'facebook.com',
        'www.facebook.com',
        'm.facebook.com',
        'web.facebook.com',
        'fb.com',
        'www.fb.com',
        'shopee.co.id',
        'www.shopee.co.id',
        'shope.ee',
        's.shopee.co.id',
        'tokopedia.com',
        'www.tokopedia.com',
        'm.tokopedia.com',
        'tokopedia.link',
        'inamikro.co.id',
        'www.inamikro.co.id',
    ];

    /**
     * Attributes whose URI values must be validated against dangerous schemes.
     *
     * @var array<int, string>
     */
    private const array URI_ATTRIBUTES = [
        'href',
        'src',
        'action',
        'formaction',
        'xlink:href',
        'data',
        'poster',
        'background',
    ];

    /**
     * Strip dangerous XSS vectors from HTML, ensure permanent INAmikro footer, and inject the single canonical CLIENT_JS script.
     */
    public static function sanitize(string $html, ?string $siteName = null): string
    {
        if (class_exists(HTMLDocument::class)) {
            $document = HTMLDocument::createFromString($html, LIBXML_NOERROR);

            foreach (self::BLOCKED_TAGS as $tag) {
                foreach (iterator_to_array($document->getElementsByTagNameNS('*', $tag)) as $node) {
                    $node->parentNode?->removeChild($node);
                }
            }

            foreach (iterator_to_array($document->getElementsByTagNameNS('*', 'meta')) as $meta) {
                if ($meta instanceof Element && $meta->hasAttribute('http-equiv')) {
                    $meta->parentNode?->removeChild($meta);
                }
            }

            foreach ($document->getElementsByTagNameNS('*', '*') as $element) {
                self::sanitizeElementAttributes($element);
            }

            $targetBody = $document->body;

            if ($targetBody === null) {
                $targetBody = $document->createElement('body');
                $document->documentElement?->appendChild($targetBody);
            }

            self::ensurePermanentFooterDom($document, $targetBody, $siteName);

            $script = $document->createElement('script');
            $script->textContent = self::CLIENT_JS;
            $targetBody->appendChild($script);

            return $document->saveHtml();
        }

        $document = new \DOMDocument;
        $prevErrors = libxml_use_internal_errors(true);
        $encodedHtml = mb_encode_numericentity($html, [0x80, 0x10FFFF, 0, 0x1FFFFF], 'UTF-8');
        $document->loadHTML($encodedHtml, LIBXML_NOERROR | LIBXML_NOWARNING);
        libxml_clear_errors();
        libxml_use_internal_errors($prevErrors);

        foreach (self::BLOCKED_TAGS as $tag) {
            $nodes = $document->getElementsByTagName($tag);
            while ($node = $nodes->item(0)) {
                $node->parentNode?->removeChild($node);
            }
        }

        $metas = $document->getElementsByTagName('meta');
        $metasToRemove = [];
        foreach ($metas as $meta) {
            if ($meta instanceof \DOMElement && $meta->hasAttribute('http-equiv')) {
                $metasToRemove[] = $meta;
            }
        }
        foreach ($metasToRemove as $meta) {
            $meta->parentNode?->removeChild($meta);
        }

        $allElements = $document->getElementsByTagName('*');
        foreach ($allElements as $element) {
            self::sanitizeElementAttributes($element);
        }

        $targetBody = $document->getElementsByTagName('body')->item(0);

        if ($targetBody === null) {
            $targetBody = $document->createElement('body');
            $document->documentElement?->appendChild($targetBody);
        }

        self::ensurePermanentFooterDom($document, $targetBody, $siteName);

        $placeholderToken = '###CLIENT_JS_PLACEHOLDER_TOKEN_'.md5(self::CLIENT_JS).'###';
        $targetBody->appendChild($document->createTextNode($placeholderToken));

        $output = (string) $document->saveHTML();
        $output = mb_decode_numericentity($output, [0x80, 0x10FFFF, 0, 0x1FFFFF], 'UTF-8');
        $output = str_replace(
            ['&mdash;', '&ndash;', '&hellip;', '&bull;', '&middot;', '&copy;', '&reg;', '&trade;', '&#9679;'],
            ['—', '–', '…', '●', '·', '©', '®', '™', '●'],
            $output
        );

        return str_replace($placeholderToken, '<script>'.self::CLIENT_JS.'</script>', $output);
    }

    /**
     * Guarantee every sanitized site contains the permanent INAmikro copyright footer.
     */
    private static function ensurePermanentFooterDom(object $document, object $body, ?string $siteName): void
    {
        $hasPermanentFooter = false;
        foreach ($document->getElementsByTagName('*') as $el) {
            if ($el->hasAttribute('data-inaweb-footer')) {
                $hasPermanentFooter = true;
                break;
            }
        }

        if ($hasPermanentFooter) {
            return;
        }

        $resolvedName = trim((string) $siteName);
        if ($resolvedName === '') {
            $titleEl = $document->getElementsByTagName('title')->item(0);
            $rawTitle = trim((string) ($titleEl?->textContent ?? ''));
            $parts = preg_split('/\s*[-–—|]\s*/u', $rawTitle);
            $resolvedName = trim((string) ($parts[0] ?? ''));
        }
        if ($resolvedName === '') {
            $resolvedName = 'Usaha UMKM';
        }

        $year = date('Y');
        $footerEl = $document->getElementsByTagName('footer')->item(0);

        if ($footerEl !== null) {
            $container = $document->createElement('div');
            $container->setAttribute('data-inaweb-footer', '1');
            $container->setAttribute('style', 'margin-top:16px;padding-top:14px;border-top:1px solid rgba(148,163,184,.25);text-align:center;font-size:12px;opacity:.85');
            $container->appendChild($document->createTextNode("© {$year} {$resolvedName}. Hak cipta dilindungi. Supported By "));
            $bold = $document->createElement('b');
            $bold->textContent = 'INAmikro';
            $container->appendChild($bold);
            $footerEl->appendChild($container);

            return;
        }

        $footer = $document->createElement('footer');
        $footer->setAttribute('data-inaweb-footer', '1');
        $footer->setAttribute('style', 'border-top:1px solid rgba(148,163,184,.25);padding:22px 20px;text-align:center;font-size:12px;color:#64748b;background:#fff');
        $footer->appendChild($document->createTextNode("© {$year} {$resolvedName}. Hak cipta dilindungi. Supported By "));
        $bold = $document->createElement('b');
        $bold->textContent = 'INAmikro';
        $footer->appendChild($bold);
        $body->appendChild($footer);
    }

    /**
     * Compute the base64-encoded SHA-256 CSP source hash for CLIENT_JS.
     */
    public static function cspScriptHash(): string
    {
        return 'sha256-'.base64_encode(hash('sha256', self::CLIENT_JS, true));
    }

    /**
     * Build the strict Content-Security-Policy header for published public microsites.
     */
    public static function cspHeader(): string
    {
        return "default-src 'self'; script-src '".self::cspScriptHash()."'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self';";
    }

    /**
     * Remove inline event handlers, srcdoc, and dangerous URI/style attributes from an element.
     */
    private static function sanitizeElementAttributes(object $element): void
    {
        $toRemove = [];

        foreach ($element->attributes as $attribute) {
            $attrName = strtolower($attribute->name);

            if (str_starts_with($attrName, 'on') || $attrName === 'srcdoc') {
                $toRemove[] = $attribute->name;

                continue;
            }

            if ($attrName === 'style' && self::isUnsafeStyleValue($attribute->value)) {
                $toRemove[] = $attribute->name;

                continue;
            }

            if (in_array($attrName, self::URI_ATTRIBUTES, true) && self::isUnsafeUri($attribute->value, $attrName)) {
                $toRemove[] = $attribute->name;

                continue;
            }

            if (strtolower((string) ($element->tagName ?? '')) === 'a' && $attrName === 'href' && self::isDisallowedExternalLink($attribute->value)) {
                $toRemove[] = $attribute->name;
            }
        }

        foreach ($toRemove as $attributeName) {
            $element->removeAttribute($attributeName);
        }
    }

    /**
     * Determine whether an attribute URI uses a dangerous scheme such as javascript: or vbscript:.
     */
    private static function isUnsafeUri(string $value, string $attributeName): bool
    {
        $decoded = html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $normalized = preg_replace('/[\x00-\x20]+/', '', strtolower($decoded)) ?? '';

        if (str_starts_with($normalized, 'javascript:') || str_starts_with($normalized, 'vbscript:')) {
            return true;
        }

        if (str_starts_with($normalized, 'data:')) {
            if (in_array($attributeName, ['src', 'poster'], true)) {
                return preg_match('/^data:image\/(png|jpeg|jpg|gif|webp|avif)[;,]/', $normalized) !== 1;
            }

            return true;
        }

        return false;
    }

    /**
     * Reject external anchor links pointing outside the approved official domains (e.g. gambling/phishing URLs).
     */
    private static function isDisallowedExternalLink(string $value): bool
    {
        $trimmed = trim(html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        if ($trimmed === '' || str_starts_with($trimmed, '#') || str_starts_with($trimmed, '/')) {
            return false;
        }

        if (str_starts_with($trimmed, '//')) {
            return true;
        }

        if (preg_match('/^(mailto:|tel:)/i', $trimmed) === 1) {
            return false;
        }

        if (preg_match('/^https?:\/\//i', $trimmed) !== 1) {
            return false;
        }

        $parsed = parse_url($trimmed);
        $host = strtolower((string) ($parsed['host'] ?? ''));

        if ($host === '' || isset($parsed['user']) || isset($parsed['pass'])) {
            return true;
        }

        $appHost = strtolower((string) parse_url((string) config('app.url', ''), PHP_URL_HOST));
        $allowedHosts = $appHost !== ''
            ? [...self::ALLOWED_EXTERNAL_LINK_HOSTS, $appHost]
            : self::ALLOWED_EXTERNAL_LINK_HOSTS;

        return ! in_array($host, $allowedHosts, true);
    }

    /**
     * Determine whether an inline style attribute contains script-execution constructs.
     */
    private static function isUnsafeStyleValue(string $value): bool
    {
        $decoded = html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $normalized = preg_replace('/[\x00-\x20]+/', '', strtolower($decoded)) ?? '';

        return str_contains($normalized, 'javascript:')
            || str_contains($normalized, 'vbscript:')
            || str_contains($normalized, 'expression(');
    }
}
