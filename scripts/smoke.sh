#!/usr/bin/env bash
# Starts a throwaway server (temporary DB/uploads) and checks the API end to end. Usage: npm run smoke
set -u
D=$(mktemp -d);export DB_PATH=$D/t.db UPLOAD_DIR=$D/up PORT=${SMOKE_PORT:-3099} SITE_URL=https://example.test
npx tsx server/create-admin.ts smoke@test.dev 'smoke-password-1' >/dev/null
setsid npx tsx server/index.ts >$D/log 2>&1 & SP=$!; trap 'kill -- -$SP 2>/dev/null' EXIT
sleep 3;A=http://127.0.0.1:$PORT;J='Content-Type: application/json';X='X-Requested-With: ict-admin';F=0
chk(){ [ "$2" = "$3" ] && echo "ok   $1" || { echo "FAIL $1 (got $2, want $3)"; F=1; }; }
has(){ echo "$2" | grep -q "$3" && echo "ok   $1" || { echo "FAIL $1"; F=1; }; }
code(){ curl -s -o /dev/null -w '%{http_code}' "$@"; }
python3 -c "import base64;open('$D/p.png','wb').write(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg=='))";echo x>$D/bad.exe
Q='{"fullName":"T","phone":"6","eventType":"weddings","eventDate":"2027-01-10","location":"Y","services":["P"]}'
chk "quote invalid rejected" "$(code -X POST $A/api/quotes -H "$J" -d '{"fullName":""}')" 400
chk "quote valid stored" "$(code -X POST $A/api/quotes -H "$J" -H 'Idempotency-Key: k1' -d "$Q")" 200
has "quote duplicate ignored" "$(curl -s -X POST $A/api/quotes -H "$J" -H 'Idempotency-Key: k1' -d "$Q")" '"duplicate":true'
chk "studio quote without service rejected" "$(code -X POST $A/api/quotes -H "$J" -d '{"fullName":"T","email":"t@x.co","phone":"6","message":"m"}')" 400
chk "studio quote stored" "$(code -X POST $A/api/quotes -H "$J" -d '{"fullName":"Studio","email":"s@x.co","phone":"699","service":"BRAND IDENTITY PACK","budget":"50,000 – 150,000 XAF","contactMethod":"whatsapp","message":"A project"}')" 200
chk "contact invalid rejected" "$(code -X POST $A/api/contact -H "$J" -d '{"name":"a"}')" 400
chk "contact valid stored" "$(code -X POST $A/api/contact -H "$J" -d '{"name":"a","email":"a@b.co","subject":"s","message":"m"}')" 200
chk "admin API needs login" "$(code $A/api/admin/quotes)" 401
chk "wrong password refused" "$(code -X POST $A/api/admin/login -H "$J" -d '{"email":"smoke@test.dev","password":"x"}')" 401
chk "login ok" "$(code -c $D/cj -X POST $A/api/admin/login -H "$J" -d '{"email":"smoke@test.dev","password":"smoke-password-1"}')" 200
chk "change without CSRF header refused" "$(code -b $D/cj -X PATCH $A/api/admin/quotes/1 -H "$J" -d '{"status":"reviewed"}')" 403
chk "quote status updated" "$(code -b $D/cj -H "$X" -H "$J" -X PATCH $A/api/admin/quotes/1 -d '{"status":"reviewed"}')" 200
has "contact message listed" "$(curl -s -b $D/cj $A/api/admin/messages)" '"subject":"s"'
chk "upload non-image refused" "$(code -b $D/cj -H "$X" -X POST $A/api/admin/media -F file=@$D/bad.exe)" 415
chk "upload without login refused" "$(code -X POST $A/api/admin/media -F file=@$D/p.png)" 401
chk "upload image ok" "$(code -b $D/cj -H "$X" -X POST $A/api/admin/media -F credit=T -F file=@$D/p.png)" 200
curl -s -b $D/cj -H "$X" -H "$J" -X POST $A/api/admin/items/news -d '{"data":{"title":{"en":"Hello","fr":"Salut"}},"published":false}' >/dev/null
has "draft hidden from public" "$(curl -s $A/api/items/news)" '^\[\]$'
curl -s -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/items/news/1 -d '{"data":{"title":{"en":"Hello","fr":"Salut"}},"published":true}' >/dev/null
chk "published article visible" "$(code $A/api/items/news/hello)" 200
chk "unknown content type 404" "$(code $A/api/items/users)" 404
chk "bad social URL refused" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/settings -d '{"facebook":"javascript:1"}')" 400
curl -s -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/settings -d '{"notify_email":"p@x.org","email":"c@x.org"}' >/dev/null
has "private setting not public" "$(curl -s $A/api/settings)" '^{"email":"c@x.org"}$'
chk "negative price refused" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/prices -d '{"weddings":[-1,1,1,1,1]}')" 400
chk "SEO article page" "$(code $A/en/news/hello)" 200
has "SEO canonical + hreflang" "$(curl -s $A/fr/actualites/hello)" 'hreflang="en" href="https://example.test/en/news/hello"'
chk "unknown page 404" "$(code $A/nope)" 404
curl -s -b $D/cj -H "$X" -H "$J" -X POST $A/api/admin/items/shows -d '{"data":{"name":"Angle Mort","description":{"en":"Talk show.","fr":"Débat."}},"published":true}' >/dev/null
chk "show API by slug" "$(code $A/api/items/shows/angle-mort)" 200
chk "SEO show page" "$(code $A/en/tv-shows/angle-mort)" 200
chk "production service detail page" "$(code $A/en/production/audiovisual-production)" 200
has "production detail title + Service" "$(curl -s $A/fr/production/web-design-development)" '<title>CONCEPTION &amp; DÉVELOPPEMENT WEB · ICT.RTV</title>.*"@type":"Service"'
chk "unknown production service 404" "$(code $A/en/production/nope)" 404
has "production service in sitemap" "$(curl -s $A/sitemap.xml)" 'en/production/creative-solutions'
chk "production text change needs login" "$(code -X PUT $A/api/admin/production-content -H "$J" -d '{}')" 401
chk "production text invalid key refused" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/production-content -d '{"bad key":"x"}')" 400
chk "production texts saved" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/production-content -d '{"svc.web-design-development.title.fr":"SITES WEB","ui.heroTitle.fr":"Creatifs !"}')" 200
has "production texts public" "$(curl -s $A/api/production-content)" '"ui.heroTitle.fr":"Creatifs !"'
has "production text used in SEO title" "$(curl -s $A/fr/production/web-design-development)" '<title>SITES WEB · ICT.RTV</title>'
has "SEO show title + TVSeries" "$(curl -s $A/fr/tv-emissions/angle-mort)" '<title>Angle Mort · ICT.RTV</title>.*TVSeries'
chk "unknown show 404" "$(code $A/en/tv-shows/nope)" 404
has "show in sitemap" "$(curl -s $A/sitemap.xml)" 'tv-emissions/angle-mort'
chk "sitemap" "$(code $A/sitemap.xml)" 200
M=$(curl -s -b $D/cj -H "$X" -X POST $A/api/admin/media -F credit=Photo -F file=@$D/p.png);MID=$(echo "$M"|python3 -c "import sys,json;print(json.load(sys.stdin)['id'])")
chk "photo slots listed (60)" "$(curl -s -b $D/cj $A/api/admin/slots|python3 -c "import sys,json;print(len(json.load(sys.stdin)))")" 60
chk "slot change needs login" "$(code -X PUT $A/api/admin/slots/about.main -H "$J" -d '{"mediaId":1}')" 401
chk "unknown slot refused" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/slots/evil.slot -d "{\"mediaId\":$MID}")" 404
chk "slot with missing media refused" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/slots/about.main -d '{"mediaId":9999}')" 400
chk "slot assigned" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/slots/about.main -d "{\"mediaId\":$MID}")" 200
has "slot visible publicly" "$(curl -s $A/api/slots)" '"about.main":{"path":"/uploads/'
chk "slot cleared" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/slots/about.main -d '{"mediaId":null}')" 200
python3 -c "open('$D/v.mp4','wb').write(b'\\0\\0\\0\\x18ftypmp42'+bytes(64))"
VID=$(curl -s -b $D/cj -H "$X" -X POST $A/api/admin/media -F credit=V -F file=@$D/v.mp4|python3 -c "import sys,json;print(json.load(sys.stdin)['id'])")
chk "hero video slot refuses an image" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/slots/home.hero.video -d "{\"mediaId\":$MID}")" 400
chk "image slot refuses a video" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/slots/home.hero.still -d "{\"mediaId\":$VID}")" 400
chk "hero video assigned" "$(code -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/slots/home.hero.video -d "{\"mediaId\":$VID}")" 200
has "hero video public, kind video" "$(curl -s $A/api/slots)" '"home.hero.video":{"path":"/uploads/[0-9a-f]*.mp4","thumb":[^,]*,"credit":"V","kind":"video"}'
curl -s -b $D/cj -H "$X" -H "$J" -X PUT $A/api/admin/slots/home.hero.video -d '{"mediaId":null}' >/dev/null
has "slot empty publicly" "$(curl -s $A/api/slots)" '^{}$'
curl -s -b $D/cj -H "$X" -H "$J" -X POST $A/api/admin/items/events -d '{"data":{"title":{"en":"Open Day","fr":"Portes ouvertes"},"description":{"en":"Visit us."},"location":"Campus"},"published":true,"date":"2027-03-01T10:00"}' >/dev/null
curl -s -b $D/cj -H "$X" -H "$J" -X POST $A/api/admin/items/events -d '{"data":{"title":{"en":"Hidden"}},"published":false}' >/dev/null
chk "event detail page" "$(code $A/en/events/open-day)" 200
has "event structured data" "$(curl -s $A/fr/evenements/open-day)" '"@type":"Event"'
chk "unpublished event page 404" "$(code $A/en/events/hidden)" 404
curl -s -b $D/cj -H "$X" -H "$J" -X POST $A/api/admin/items/stats -d '{"data":{"label":{"fr":"Projets"},"value":"42","source":"ICT.RTV, 2026"},"published":true}' >/dev/null
has "statistic public with source" "$(curl -s $A/api/items/stats)" '"source":"ICT.RTV, 2026"'
curl -s -b $D/cj -H "$X" -H "$J" -X POST $A/api/admin/items/radio -d '{"data":{"title":{"en":"Morning show"},"presenters":"A. B."},"published":true}' >/dev/null
has "radio programme public" "$(curl -s $A/api/items/radio)" '"presenters":"A. B."'
chk "quote deleted" "$(code -b $D/cj -H "$X" -X DELETE $A/api/admin/quotes/1)" 200
chk "logout (JSON header, empty body, as the browser sends it)" "$(code -b $D/cj -H "$X" -H "$J" -X POST $A/api/admin/logout)" 200
chk "invalid JSON still refused" "$(code -X POST $A/api/contact -H "$J" -d '{bad')" 400
chk "session closed after logout" "$(code -b $D/cj $A/api/admin/quotes)" 401
for i in 1 2 3 4 5 6; do R=$(code -X POST $A/api/admin/login -H "$J" -d '{"email":"a@b.c","password":"x"}'); done
chk "login rate limit (6th attempt)" "$R" 429
[ $F = 0 ] && echo "ALL PASSED" || { echo "SOME FAILED"; exit 1; }
