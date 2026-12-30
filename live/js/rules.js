// KPL Season 3 match rules, English and Hindi. Copied from shyamkandu/kpl-auction (view.html).
export const KPL_RULES = (function () {
  // item: [kind, label, text, outcome, note]; kind: info | yes | no | grp (small group heading)
  var R = {
    en: {
      tab: 'Rules', title: 'Match Rules and Regulations', season: 'KPL Season 3',
      intro: 'Let\u2019s keep it fun, fair, and easy to follow! Here\u2019s a quick breakdown of the rules. Read carefully and play with good spirit!',
      outro: ['Let\u2019s make KPL S3 the best yet!', 'Play hard, play fair, and enjoy!', 'Questions? Ask before the match!'],
      sections: [
        { k: 'basics', h: 'Match basics', items: [
          ['yes', 'Format', '4-over match (each team bowls 4 overs).'],
          ['yes', 'Bowlers', 'Must use 4 different bowlers (overs may be reduced if needed).'],
          ['yes', 'Toss and timing', 'Teams must be ready 15 mins before their match (toss happens during the innings break of the current game).']] },
        { k: 'bowl', h: 'Bowling rules', items: [
          ['no', '', 'No sidearm bowling (only standard action allowed).'],
          ['grp', 'Crease / box rule'],
          ['info', '', 'Bowler must deliver from the marked box.'],
          ['info', '', 'Foot over the line', 'No Ball', 'Even if just touching.']] },
        { k: 'bat', h: 'Batting and extras', items: [
          ['grp', 'Crease / box rule'],
          ['info', '', 'The batsman must remain inside the crease until the bowler releases the ball from their hand.'],
          ['info', '', 'Only after the ball is released, the batsman is allowed to move forward or step out of the crease.'],
          ['yes', 'Extras allowed', 'Byes, leg byes, overthrows.'],
          ['grp', 'No-ball rules'],
          ['yes', '', 'Runs scored off a no-ball count.'],
          ['info', '', 'Run-outs and stumpings on a no-ball', 'OUT', 'Ball still counts.'],
          ['grp', 'Wide ball rules'],
          ['info', '', 'Stumping on a wide', 'OUT', 'Ball counts + runs scored.']] },
        { k: 'net', h: 'Net rules', tag: 'Important', items: [
          ['info', '', 'Side net hit', 'NOT OUT'],
          ['info', '', 'Upper net hit and caught', 'OUT'],
          ['info', '', 'Ball goes from upper net to front net', '4 runs'],
          ['info', '', 'Straight net (back net) hit', '6 runs']] },
        { k: 'dress', h: 'Dress code', tag: 'Mandatory', items: [
          ['yes', '', 'Team jerseys and tracks must be worn by all 10 playing members.']] },
        { k: 'fair', h: 'Umpire and fair play', items: [
          ['info', '', 'Umpire\u2019s decision', 'FINAL', 'No arguments.'],
          ['yes', '', 'Sportsmanship first!'],
          ['no', '', 'No verbal or physical abuse. Play with respect.'],
          ['info', '', 'Any extra rules will be explained on the ground if needed.']] }
      ]
    },
    hi: {
      tab: 'Rules', title: 'Match Rules \u0914\u0930 Regulations', season: 'KPL Season 3',
      intro: '\u0916\u0947\u0932 \u0915\u094b fun, fair \u0914\u0930 \u0906\u0938\u093e\u0928 \u0930\u0916\u0947\u0902! \u0928\u0940\u091a\u0947 rules \u0927\u094d\u092f\u093e\u0928 \u0938\u0947 \u092a\u0922\u093c\u0947\u0902 \u0914\u0930 \u0905\u091a\u094d\u091b\u0940 spirit \u0915\u0947 \u0938\u093e\u0925 \u0916\u0947\u0932\u0947\u0902!',
      outro: ['KPL S3 \u0915\u094b \u0938\u092c\u0938\u0947 best \u092c\u0928\u093e\u0924\u0947 \u0939\u0948\u0902!', 'Play hard, play fair, \u0914\u0930 enjoy \u0915\u0930\u0947\u0902!', '\u0915\u094b\u0908 question \u0939\u0948? Match \u0938\u0947 \u092a\u0939\u0932\u0947 \u092a\u0942\u091b \u0932\u0947\u0902!'],
      sections: [
        { k: 'basics', h: 'Match Basics', items: [
          ['yes', 'Format', '4-over match (\u0939\u0930 team 4 overs bowl \u0915\u0930\u0947\u0917\u0940)'],
          ['yes', 'Bowlers', '4 \u0905\u0932\u0917-\u0905\u0932\u0917 bowlers \u0938\u0947 bowling \u0915\u0930\u093e\u0928\u0940 \u0939\u094b\u0917\u0940 (\u091c\u0930\u0942\u0930\u0924 \u092a\u0921\u093c\u0928\u0947 \u092a\u0930 overs \u0915\u092e \u0939\u094b \u0938\u0915\u0924\u0947 \u0939\u0948\u0902)'],
          ['yes', 'Toss & Timing', 'Teams \u0915\u094b \u0905\u092a\u0928\u0947 match \u0938\u0947 15 \u092e\u093f\u0928\u091f \u092a\u0939\u0932\u0947 ready \u0930\u0939\u0928\u093e \u0939\u094b\u0917\u093e (Toss current match \u0915\u0940 innings break \u092e\u0947\u0902 \u0939\u094b\u0917\u093e)']] },
        { k: 'bowl', h: 'Bowling Rules', items: [
          ['no', '', 'Sidearm bowling allowed \u0928\u0939\u0940\u0902 \u0939\u0948 (sirf standard bowling action allowed \u0939\u0948)'],
          ['grp', 'Crease / Box Rule'],
          ['info', '', 'Bowler \u0915\u094b marked box \u0915\u0947 \u0905\u0902\u0926\u0930 \u0938\u0947 \u0939\u0940 ball deliver \u0915\u0930\u0928\u0940 \u0939\u094b\u0917\u0940'],
          ['info', '', 'Line \u0915\u0947 \u090a\u092a\u0930 foot \u0906\u092f\u093e (touch \u092d\u0940 \u0915\u093f\u092f\u093e)', 'No Ball']] },
        { k: 'bat', h: 'Batting & Extras', items: [
          ['grp', 'Crease / Box Rule'],
          ['info', '', 'Batsman \u0915\u094b ball release \u0939\u094b\u0928\u0947 \u0924\u0915 crease \u0915\u0947 \u0905\u0902\u0926\u0930 \u0930\u0939\u0928\u093e \u0939\u094b\u0917\u093e'],
          ['info', '', 'Ball release \u0939\u094b\u0928\u0947 \u0915\u0947 \u092c\u093e\u0926 \u0939\u0940 batsman \u0906\u0917\u0947 \u0906 \u0938\u0915\u0924\u093e \u0939\u0948 \u092f\u093e crease \u0938\u0947 \u092c\u093e\u0939\u0930 \u091c\u093e \u0938\u0915\u0924\u093e \u0939\u0948'],
          ['yes', 'Extras allowed', 'Byes, Leg Byes, Overthrows'],
          ['grp', 'No-Ball Rules'],
          ['yes', '', 'No-ball \u092a\u0930 \u092c\u0928\u0947 runs count \u0939\u094b\u0902\u0917\u0947'],
          ['info', '', 'No-ball \u092a\u0930 Run-out / Stumping', 'OUT', 'Ball count \u0939\u094b\u0917\u0940'],
          ['grp', 'Wide Ball Rules'],
          ['info', '', 'Wide \u092a\u0930 Stumping', 'OUT', 'Ball count \u0939\u094b\u0917\u0940 + runs count \u0939\u094b\u0902\u0917\u0947']] },
        { k: 'net', h: 'Net Rules', tag: 'Important', items: [
          ['info', '', 'Side net hit', 'NOT OUT'],
          ['info', '', 'Upper net hit & caught', 'OUT'],
          ['info', '', 'Ball upper net \u0938\u0947 front net \u091c\u093e\u090f', '4 runs'],
          ['info', '', 'Straight net (back net) hit', '6 runs']] },
        { k: 'dress', h: 'Dress Code', tag: 'Mandatory', items: [
          ['yes', '', '\u0938\u092d\u0940 10 playing members \u0915\u0947 \u0932\u093f\u090f team jersey \u0914\u0930 tracks \u092a\u0939\u0928\u0928\u093e compulsory \u0939\u0948']] },
        { k: 'fair', h: 'Umpire & Fair Play', items: [
          ['info', '', 'Umpire \u0915\u093e decision', 'FINAL', '\u0915\u094b\u0908 argument \u0928\u0939\u0940\u0902'],
          ['yes', '', 'Sportsmanship \u0938\u092c\u0938\u0947 \u092a\u0939\u0932\u0947'],
          ['no', '', 'Verbal \u092f\u093e physical abuse allowed \u0928\u0939\u0940\u0902 \u0939\u0948, respect \u0915\u0947 \u0938\u093e\u0925 \u0916\u0947\u0932\u0947\u0902'],
          ['info', '', '\u0905\u0917\u0930 \u091c\u0930\u0942\u0930\u0924 \u092a\u0921\u093c\u0940 \u0924\u094b extra rules ground \u092a\u0930 explain \u0915\u093f\u090f \u091c\u093e\u090f\u0902\u0917\u0947']] }
      ]
    }
  };
  var ICON = {
    basics: '<path d="M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0z"/><path d="M12 7v5l3 2"/>',
    bowl: '<circle cx="12" cy="12" r="8"/><path d="M7 6.5c2.5 2.5 2.5 8.5 0 11M17 6.5c-2.5 2.5-2.5 8.5 0 11"/>',
    bat: '<path d="M14.5 4.5l5 5-9 9a2 2 0 0 1-2.8 0l-2.2-2.2a2 2 0 0 1 0-2.8z"/><path d="M4 20l2.5-2.5"/>',
    net: '<path d="M4 4h16v16H4z"/><path d="M4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>',
    dress: '<path d="M9 3l-5 3 2 4 2-1v12h8V9l2 1 2-4-5-3a3 3 0 0 1-6 0z"/>',
    fair: '<path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>'
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function oc(o) { return /NOT OUT/.test(o) ? 'safe' : /OUT/.test(o) ? 'out' : /run/i.test(o) ? 'runs' : /FINAL/.test(o) ? 'final' : 'nb'; }
  function item(x) {
    if (x[0] === 'grp') return '<li class="kr-grp">' + esc(x[1]) + '</li>';
    var mark = x[0] === 'yes' ? '<i class="kr-m yes" role="img" aria-label="Allowed"></i>' : x[0] === 'no' ? '<i class="kr-m no" role="img" aria-label="Not allowed"></i>' : '<i class="kr-m dot"></i>';
    return '<li class="kr-i' + (x[3] ? ' has-o' : '') + '">' + mark + '<div class="kr-t">' + (x[1] ? '<b>' + esc(x[1]) + ':</b> ' : '') + esc(x[2]) +
      (x[4] ? '<span class="kr-n">' + esc(x[4]) + '</span>' : '') + '</div>' + (x[3] ? '<span class="kr-o ' + oc(x[3]) + '">' + esc(x[3]) + '</span>' : '') + '</li>';
  }
  function html(lang, actAttr) {
    var L = R[lang] || R.en;
    function sw(code, label) { return '<button type="button" class="kr-lang' + ((R[lang] ? lang : 'en') === code ? ' on' : '') + '" ' + actAttr + ' data-lang="' + code + '" lang="' + code + '">' + label + '</button>'; }
    return '<div class="kr" lang="' + (L === R.hi ? 'hi' : 'en') + '"><div class="kr-hero"><div><div class="kr-season">' + esc(L.season) + '</div><h2 class="kr-title">' + esc(L.title) + '</h2><p class="kr-intro">' + esc(L.intro) + '</p></div>' +
      '<div class="kr-sw" role="group" aria-label="Language">' + sw('en', 'English') + sw('hi', '\u0939\u093f\u0902\u0926\u0940') + '</div></div>' +
      '<div class="kr-grid">' + L.sections.map(function (s) {
        return '<section class="kr-card kr-' + s.k + '"><div class="kr-h"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[s.k] + '</svg><h3>' + esc(s.h) + '</h3>' + (s.tag ? '<span class="kr-tag">' + esc(s.tag) + '</span>' : '') + '</div><ul>' + s.items.map(item).join('') + '</ul></section>';
      }).join('') + '</div><div class="kr-foot"><b>' + esc(L.outro[0]) + '</b> ' + esc(L.outro[1]) + '<span>' + esc(L.outro[2]) + '</span></div></div>';
  }
  function lang() { try { return localStorage.getItem('kpl.rulesLang') || 'en'; } catch (e) { return 'en'; } }
  function setLang(v) { try { localStorage.setItem('kpl.rulesLang', v === 'hi' ? 'hi' : 'en'); } catch (e) {} }
  return { data: R, html: html, lang: lang, setLang: setLang };
})();
