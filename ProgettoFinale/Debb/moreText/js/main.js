(function () {
  "use strict";
  const header = document.querySelector(".site-header");
  const railLinks = Array.from(document.querySelectorAll(".rail a"));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const flat = window.matchMedia("(prefers-reduced-motion: reduce), (max-height: 560px)");

  const DATA = {"ai":[[2000,3484],[2001,3689],[2002,5524],[2003,5201],[2004,5238],[2005,6077],[2006,6910],[2007,7255],[2008,7527],[2009,8205],[2010,8702],[2011,8954],[2012,9542],[2013,9797],[2014,10313],[2015,10009],[2016,10947],[2017,10999],[2018,12073],[2019,12691],[2020,13551],[2021,13484],[2022,13002],[2023,13628],[2024,15168],[2025,18286],[2026,27223]],"peer":[[2019,87.6],[2020,87.0],[2021,86.7],[2022,86.8],[2023,86.1],[2024,84.6],[2025,81.3],[2026,60.2]],"glob":[[2000,100599],[2001,106790],[2002,126615],[2003,128496],[2004,130652],[2005,145557],[2006,156138],[2007,167889],[2008,173312],[2009,182073],[2010,185904],[2011,200113],[2012,201646],[2013,210366],[2014,219990],[2015,217402],[2016,220399],[2017,219444],[2018,225181],[2019,225120],[2020,273348],[2021,263420],[2022,234730],[2023,230836],[2024,234723],[2025,265581],[2026,427377]],"geo":[["United States",2702,5150],["China",1294,3492],["United Kingdom",693,1272],["Germany",466,1037],["France",679,881],["Italy",311,809],["Canada",347,668],["Japan",319,695],["Switzerland",172,344],["India",371,1007]]};
  const RED="#b61b13", INK="#2b2b2b", GREY="#9aa3b2", ENODE="#f4a09a";
  const fmt = n => n.toLocaleString("en-US");
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => { v = clamp(v); return v*v*(3-2*v); };
  const lerp = (a,b,t) => a+(b-a)*t;
  const T = (x,y,s,a,c) => `<text x="${x}" y="${y}" text-anchor="${a||"middle"}"${c?` style="fill:${c}"`:""}>${s}</text>`;
  const at = (d,y) => d.find(q=>q[0]===y)[1];

  /* generic line chart */
  function lines(series, x0, x1, max, until, unit, chartTop = 40) {
    const X = v => 70+(v-x0)/(x1-x0)*780, Y = v => 380-v/max*(380-chartTop);
    let s = "";
    for (let i=0;i<=4;i++) {
      const v=max*i/4, y=Y(v), labelY=i===0 ? y-10 : y+5;
      s += `<path d="M70 ${y}H850" stroke="#8883"/>` + T(60,labelY,fmt(v)+unit,"end");
    }
    s += T(70,410,x0) + T(850,410,x1) + T(460,410,Math.round((x0+x1)/2));
    series.forEach(([name,d,col]) => {
      const pts = d.filter(q => q[0] <= Math.floor(until));
      const nx = d.find(q => q[0] === Math.floor(until)+1);
      if (!pts.length) return;
      const last = pts[pts.length-1], f = until%1;
      const end = nx ? [last[0]+f, last[1]+(nx[1]-last[1])*f] : last;
      s += `<polyline fill="none" stroke="${col}" stroke-width="4" points="${pts.concat([end]).map(q=>X(q[0])+","+Y(q[1])).join(" ")}"/>`;
      s += `<circle cx="${X(end[0])}" cy="${Y(end[1])}" r="6" fill="${col}"/>`;
      const prev = pts.length > 1 ? pts[pts.length-2] : null;
      const dy = prev && end[1] < prev[1] ? 24 : -14;
      s += T(X(end[0])-8,Y(end[1])+dy,fmt(last[1])+unit,"end",col);
    });
    return s;
  }
  function countries(t, reveal = 1) {
    const max = Math.max(...DATA.geo.map(g => Math.max(g[1],g[2])));
    return DATA.geo.map(([n,a,b],i) => {
      const v = Math.round((a+(b-a)*t)*reveal), y = 10+i*40, w = v/max*580;
      return T(190,y+20,n,"end") + `<rect x="200" y="${y}" width="${w}" height="28" fill="${i<2?RED:GREY}"/>` + T(210+w,y+20,fmt(v),"start");
    }).join("");
  }
  const geoSum = k => DATA.geo.reduce((s,g)=>s+g[k],0);
  const top2 = k => Math.round((DATA.geo[0][k]+DATA.geo[1][k])/geoSum(k)*100);

  /* Erdős chart (real data from data/erdos_problems.js, placeholder otherwise) */
  const esc = s => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");
  const ERDOS = (function () {
    const raw = window.ERDOS_DATA && Array.isArray(window.ERDOS_DATA.problems) ? window.ERDOS_DATA.problems.filter(p => Number.isFinite(p.year)) : [];
    const real = raw.length > 0, undated = real ? (window.ERDOS_DATA.metadata && window.ERDOS_DATA.metadata.undated) || 0 : 0;
    let problems = real ? raw : [];
    if (!real) {
      let seed = 42; const rnd = () => (seed = (seed*1664525 + 1013904223) % 4294967296) / 4294967296;
      const tags = ["number theory","graph theory","combinatorics","additive combinatorics","geometry","analysis"];
      for (let n=1; n<=320; n++) { const r = rnd();
        problems.push({ number:n*3, title:"Erdős Problem #"+n*3, year:Math.min(2026, Math.floor(1948+Math.pow(r,.45)*79)), tags:[tags[Math.floor(rnd()*tags.length)]], source:"estimated" }); }
    }
    problems.sort((a,b) => a.year-b.year || a.number-b.number);
    const y0 = problems[0].year, y1 = problems[problems.length-1].year, n = y1-y0+1;
    const counts = new Array(n).fill(0), by = Array.from({length:n}, () => []);
    problems.forEach(p => { counts[p.year-y0]++; by[p.year-y0].push(p); });
    let run = 0; const avg = counts.map((c,i) => (run += c)/(i+1));
    const peak = Math.max(...counts), pi = counts.indexOf(peak);
    return { real, undated, fromDb: problems.filter(p => p.source === "database").length, problems, y0, y1, n, counts, by, avg, peak, pi, ymax:Math.max(4, Math.ceil(peak/4)*4) };
  })();
  const EX = i => 70 + (i+.5)*780/ERDOS.n, EY = v => 380 - v/ERDOS.ymax*340;
  const E_STEP = 340/ERDOS.ymax, E_R = Math.min(3.6, E_STEP*.42, 780/ERDOS.n*.42);
  document.getElementById("erdos-total").textContent = fmt(ERDOS.problems.length);
  document.getElementById("erdos-peak").textContent = fmt(ERDOS.peak);
  document.getElementById("erdos-peak-label").textContent = "Most solved in one year (" + (ERDOS.y0+ERDOS.pi) + ")";

  const yi = y => Math.max(0, Math.min(ERDOS.n-1, y-ERDOS.y0));
  const E_COLW = 780/ERDOS.n;
  // polilinea da "from" (intero) a "to" (continuo), con interpolazione sull'ultimo tratto
  function erdosPath(vals, from, to, col, dash) {
    if (to <= from) return "";
    const pts = [[EX(from), EY(vals[from])]], last = Math.floor(to), f = to-last;
    for (let i=from+1; i<=last; i++) pts.push([EX(i), EY(vals[i])]);
    if (f > 0 && last < vals.length-1) pts.push([EX(last+f), EY(vals[last]+(vals[last+1]-vals[last])*f)]);
    return `<polyline fill="none" stroke="${col}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" ${dash?'stroke-dasharray="3 9"':""} points="${pts.map(p => p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ")}"/>`;
  }
  function erdosAt(vals, u) {
    const i = Math.min(vals.length-1, Math.floor(u)), f = u-i, nx = vals[Math.min(vals.length-1, i+1)];
    return [EX(u), EY(vals[i]+(nx-vals[i])*f)];
  }
  /* Tappe: 0 punti · 1 il lungo ritmo · 2 il picco · 3 la novità · 4 chiusura (il grafico svanisce).
     Nelle tappe 1-3 la linea si traccia nella prima parte della tappa e poi SI FERMA: la nota resta in primo piano. */
  function erdos(k, q) {
    const E = ERDOS, n = E.n, c = E.counts, i22 = yi(2022), i24 = yi(2024), i25 = yi(2025);
    const e = ease(clamp(q/.8)), hold = ease(clamp((q-.7)/.3));
    let s = `<g opacity="${(k === 4 ? 1-ease(clamp((q-.1)/.5)) : 1).toFixed(2)}">`;
    for (let i=0;i<=4;i++) { const v = E.ymax*i/4, y = EY(v); s += `<path d="M70 ${y}H850" stroke="#8883"/>` + T(60,y+5,fmt(v),"end"); }
    s += `<path d="M70 380H850" stroke="#888"/>`;
    for (let i=0;i<n;i++) if ((E.y0+i)%10 === 0) s += T(EX(i),410,E.y0+i);
    [["One solved problem",ENODE],["Solved per year",RED]].forEach(([name,col],i) => {
      if (i <= Math.min(k,1)) s += `<circle cx="${80+i*270}" cy="20" r="6" fill="${col}"/>` + T(92+i*270,25,name,"start");
    });
    // fascia evidenziata sul periodo della nota
    const band = (a,b) => `<rect x="${70+a*E_COLW}" y="40" width="${(b-a+1)*E_COLW}" height="340" fill="${RED}" opacity="${(.1*hold).toFixed(3)}"/>`;
    if (k === 1) s += band(0, i22); else if (k === 2) s += band(i24, i25); else if (k === 3) s += band(n-1, n-1);
    // un punto per problema, impilato nella colonna dell'anno
    const up = k === 0 ? n*ease(q) : n, dop = k === 0 ? 1 : k === 1 ? 1-.65*ease(clamp(q/.4)) : .35;
    E.by.forEach((list,i) => {
      const fr = clamp(up-i); if (!fr) return;
      list.forEach((p,j) => {
        const o = clamp(fr*list.length-j)*dop; if (o <= .01) return;
        const tip = esc(p.title || "Erdős Problem #"+p.number) + ((p.tags||[]).length ? " · "+esc(p.tags.join(" · ")) : "")
          + " · " + esc(erdosWhen(p));
        s += `<circle cx="${EX(i).toFixed(1)}" cy="${(380-(j+.5)*E_STEP).toFixed(1)}" r="${E_R.toFixed(2)}" fill="${ENODE}" opacity="${o.toFixed(2)}"><title>${tip}</title></circle>`;
      });
    });
    // linea rossa: tre tratti, uno per nota; l'ultimo (anno in corso) è punteggiato perché probabilmente incompleto
    if (k >= 1) {
      const u = k === 1 ? i22*e : k === 2 ? i22+(i25-i22)*e : k === 3 ? i25+(n-1-i25)*e : n-1;
      s += erdosPath(c, 0, Math.min(u,i25), RED, 0) + erdosPath(c, i25, u, RED, 1);
      const [ex,ey] = erdosAt(c, u); s += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="6" fill="${RED}"/>`;
      const lab = (x,y,txt,anchor,op) => `<g opacity="${op.toFixed(2)}">` + T(x,y,txt,anchor,RED).replace("<text ", '<text font-weight="600" ') + `</g>`;
      if (k === 1) {
        const head = c.slice(0,i22+1), pm = Math.max(...head), pj = head.indexOf(pm), left = EX(pj) > 520;
        s += lab(left ? EX(pj)-10 : EX(pj)+10, EY(pm)-12, `Busiest year up to ${E.y0+i22}: ${pm} (${E.y0+pj})`, left ? "end" : "start", hold);
      }
      if (k >= 2) {
        const op = k === 2 ? hold : 1;
        s += lab(EX(i24)-12, EY(c[i24])+4, `${E.y0+i24}: ${c[i24]} · ${E.y0+i25}: ${c[i25]}`, "end", op);
      }
      if (k >= 3 && n-1 > i25) s += lab(EX(n-1)-12, EY(c[n-1])-14, `${E.y1}: ${c[n-1]} · likely undercounted`, "end", k === 3 ? hold : 1);
    }
    return s + "</g>";
  }
  const ERDOS_BASIS = { solving_citation: r => "paper " + r, review: r => "reviewed · " + r, ai_wiki: r => "AI contributions wiki · " + r };
  const erdosWhen = p => p.basis
    ? `Solved in ${p.year} (${(ERDOS_BASIS[p.basis] || (() => p.basis))(p.reference || "")})`
    : (p.source === "estimated" ? "Solved around " : "Solved in ") + p.year;
  const eN = y => { const i = y-ERDOS.y0; return i >= 0 && i < ERDOS.n ? ERDOS.counts[i] : "—"; };

  const QUERY_ENERGY_WH = 0.34;
  const CHATGPT_TRAFFIC = window.CHATGPT_TRAFFIC;
  const countryVisitsMillions = CHATGPT_TRAFFIC.countryVisitsMillions;
  const usVisitsMillions = countryVisitsMillions["United States"];
  const nonUsPromptsPerDay = CHATGPT_TRAFFIC.globalPromptsPerDay - CHATGPT_TRAFFIC.usPromptsPerDay;
  const nonUsVisitsMillions = CHATGPT_TRAFFIC.totalVisitsMillions - usVisitsMillions;
  const countryPromptsPerDay = Object.fromEntries(Object.entries(countryVisitsMillions).map(([name, visits]) => [
    name,
    name === "United States"
      ? CHATGPT_TRAFFIC.usPromptsPerDay
      : nonUsPromptsPerDay * visits / nonUsVisitsMillions
  ]));
  const totalMappedVisitsMillions = Object.values(countryVisitsMillions).reduce((sum, visits) => sum + visits, 0);
  const otherTrafficShare = (100 * (1 - totalMappedVisitsMillions / CHATGPT_TRAFFIC.totalVisitsMillions)).toFixed(1);
  const countryKey = name => name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/&/g,"and").replace(/[^a-z0-9]/g,"");
  const countryAliases = {
    "unitedstatesofamerica":"unitedstates",
    "bosniaherzegovina":"bosniaandherzegovina",
    "republicofkorea":"southkorea",
    "korearepublicof":"southkorea",
    "russianfederation":"russia",
    "cotedivoire":"ivorycoast",
    "tanzania":"unitedrepublicoftanzania",
    "drcongo":"democraticrepublicofthecongo",
    "congo":"republicofthecongo",
    "dominicanrep":"dominicanrepublic"
  };
  const canonicalCountry = name => countryAliases[countryKey(name)] || countryKey(name);
  const maxCountryPromptsPerDay = Math.max(...Object.values(countryPromptsPerDay));
  const maxCountryEnergyMWhPerDay = maxCountryPromptsPerDay * QUERY_ENERGY_WH / 1000000;
  function dataCentreEnergy(q) {
    const historical = [[2020,269.1],[2021,297.0],[2022,324.1],[2023,360.4],[2024,415.6],[2025,485.1]];
    const projected = [[2025,485.1],[2026,560.0],[2030,945.0]];
    const x = year => 155+(year-2020)*69, y = value => 350-value/1000*270;
    const totalProgress = historical.length + projected.length - 2;
    const progress = clamp(q)*totalProgress;
    const historicalProgress = Math.min(progress,historical.length-1);
    const projectionProgress = Math.max(0,progress-(historical.length-1));
    const visiblePoints = (series,amount) => {
      const lastIndex = series.length-1, progress = Math.min(lastIndex,Math.max(0,amount));
      const last = Math.min(lastIndex,Math.floor(progress+0.001));
      const points = series.slice(0,last+1);
      if (last < lastIndex && progress > last) {
        const [year,value] = series[last], [nextYear,nextValue] = series[last+1], fraction = Math.min(1,progress-last);
        points.push([lerp(year,nextYear,fraction),lerp(value,nextValue,fraction)]);
      }
      return points;
    };
    const polyline = (series,amount,dashed) => {
      const points = visiblePoints(series,amount);
      return points.length < 2 ? "" : `<polyline fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" ${dashed?'stroke-dasharray="9 7"':""} points="${points.map(([year,value]) => `${x(year)},${y(value)}`).join(" ")}"/>`;
    };
    const marker = ([year,value],color,label) => `<circle cx="${x(year)}" cy="${y(value)}" r="5" fill="${color}"><title>${year}: ${value} TWh, ${label}</title></circle>`
      + T(x(year),y(value)-12,`${Math.round(value)}`,"middle",INK);
    const movingMarker = (series,amount,color,label) => {
      const points = visiblePoints(series,amount), [year,value] = points[points.length-1];
      return `<circle cx="${x(year)}" cy="${y(value)}" r="5" fill="${color}"><title>${year.toFixed(1)}: ${value.toFixed(1)} TWh, ${label}</title></circle>`;
    };
    let svg = "";
    for (let i=0;i<=4;i++) {
      const value = i*250, py = y(value);
      svg += `<path d="M140 ${py}H870" stroke="#8883"/>` + T(130,py+5,`${value} TWh`,"end");
    }
    svg += `<path d="M140 350H870" stroke="#888"/>`;
    for (let year=2020;year<=2026;year++) svg += T(x(year),382,year);
    svg += T(x(2030),382,2030);
    svg += polyline(historical,historicalProgress,0) + polyline(projected,projectionProgress,1);
    const completeHistory = Math.min(historical.length-1,Math.floor(historicalProgress+0.001));
    historical.slice(0,completeHistory+1).forEach(point => { svg += marker(point,RED,"IEA historical series"); });
    if (historicalProgress > completeHistory && completeHistory < historical.length-1) {
      svg += movingMarker(historical,historicalProgress,RED,"IEA historical series");
    }
    const completeProjection = Math.min(projected.length-1,Math.floor(projectionProgress+0.001));
    projected.slice(1,completeProjection+1).forEach(point => { svg += marker(point,INK,"IEA Base Case projection"); });
    if (projectionProgress > completeProjection && completeProjection < projected.length-1) {
      svg += movingMarker(projected,projectionProgress,INK,"IEA Base Case projection");
    }
    svg += `<path d="M180 28H225" stroke="${RED}" stroke-width="4"/><text x="234" y="33" text-anchor="start">Historical</text>`
      + `<path d="M380 28H425" stroke="${RED}" stroke-width="4" stroke-dasharray="9 7"/><text x="434" y="33" text-anchor="start">IEA Base Case projection</text>`;
    return svg;
  }
  function chatgptTrafficMap() {
    const countryStats = new Map(Object.entries(countryPromptsPerDay).map(([name,count]) => [canonicalCountry(name),count]));
    let svg = `<g transform="translate(20 0) scale(.86)"><text x="500" y="25" text-anchor="middle" font-weight="600">Estimated ChatGPT prompts/day · energy equivalent (MWh/day)</text>`;
    (window.WORLD_COUNTRIES || []).forEach(([,name,path]) => {
      const prompts = countryStats.get(canonicalCountry(name));
      const energyMWh = prompts === undefined ? null : prompts*QUERY_ENERGY_WH/1000000;
      const intensity = prompts === undefined ? 0 : Math.sqrt(prompts/maxCountryPromptsPerDay);
      const fill = prompts === undefined ? "#e8eaed"
        : `rgb(${Math.round(255-76*intensity)},${Math.round(239-189*intensity)},${Math.round(227-173*intensity)})`;
      const consumption = energyMWh === null ? "No estimate" : `${energyMWh.toFixed(1)} MWh/day`;
      svg += `<path class="country${prompts===undefined?"":" has-data"}" d="${path}" fill="${fill}" tabindex="0" role="img" aria-label="${esc(name)} · ${esc(consumption)}" aria-describedby="country-map-tooltip" data-tooltip="${esc(name)} · ${esc(consumption)}"></path>`;
    });
    svg += `<defs><linearGradient id="energy-scale" x1="0" x2="1"><stop offset="0" stop-color="#ffefe3"/><stop offset="1" stop-color="#b33236"/></linearGradient></defs>`
      + `<rect x="300" y="452" width="220" height="14" rx="3" fill="url(#energy-scale)"/>`
      + T(300,484,"0","start") + T(520,484,`${maxCountryEnergyMWhPerDay.toFixed(1)} MWh/day`,"end")
      + `<rect x="630" y="452" width="24" height="14" rx="3" fill="#e8eaed"/><text x="662" y="464" text-anchor="start">Unmapped: other countries (${otherTrafficShare}%)</text></g>`;
    return svg;
  }
  const MP = [
    ["Poincaré Conjecture","Solved by Perelman, 2002–2003; prize awarded in 2010","https://www.claymath.org/millennium/poincare-conjecture/"],
    ["Riemann Hypothesis","Open","https://www.claymath.org/millennium/riemann-hypothesis/"],
    ["P vs NP Problem","Open","https://www.claymath.org/millennium/p-vs-np/"],
    ["Navier–Stokes Equation","Open","https://www.claymath.org/millennium/navier-stokes-equation/"],
    ["Yang–Mills and the Mass Gap","Open","https://www.claymath.org/millennium/yang-mills-the-maths-gap/"],
    ["Hodge Conjecture","Open","https://www.claymath.org/millennium/hodge-conjecture/"],
    ["Birch and Swinnerton-Dyer Conjecture","Open","https://www.claymath.org/millennium/birch-and-swinnerton-dyer-conjecture/"]
  ];
  function millennium(k, q) {
    const aiStages = {
      3: { index:1, title:"Riemann Hypothesis", lines:["AI-assisted claims in 2026","Two Lean-formalized announcements","Human acceptance still pending"] },
      4: { index:3, title:"Navier–Stokes Equation", lines:["AI-assisted claims in 2026","Two announced attempts","Neither claim is arbitrated"] },
      5: { index:6, title:"Birch and Swinnerton-Dyer", lines:["AI-assisted Lean proof, Dec. 2026","Only the rank component","Full conjecture remains open"] },
      6: { index:4, title:"Yang–Mills & Mass Gap", lines:["AI-assisted partial claim","Existence 4D theory announced","Mass gap remains open"] },
      7: { index:5, title:"Hodge Conjecture", lines:["AI explored special cases","Some linked papers were withdrawn","Full conjecture remains open"] },
      8: { index:2, title:"P vs NP Problem", lines:["AI-era claims focused on VP ≠ VNP","Independent verification is still needed","No complete P ≠ NP proof"] }
    };
    const list = MP.map(([n,t,link],i) => {
      const o = k === 0 ? clamp(q*8-i) : 1, solved = i === 0;
      const ai = aiStages[k] && aiStages[k].index === i;
      const dim = k === 2 && solved ? .35 : 1;
      const col = solved && k >= 1 ? "#2b8a3e" : ai ? "#d97706" : RED;
      const y = 10+i*55;
      return `<g opacity="${(o*dim).toFixed(2)}"><rect x="150" y="${y}" width="6" height="38" fill="${col}"/>`
        + `<a href="${link}" target="_blank" rel="noopener">` + T(175,y+18,n,"start",INK).replace("<text ",'<text font-weight="600" style="text-decoration:underline" ')
        + `</a>`
        + T(175,y+42,t,"start").replace("<text ",'<text font-size="13" ') + `</g>`;
    }).join("");
    const ai = aiStages[k];
    if (!ai) return list;
    const y = 10+ai.index*55;
    const reveal = aiStages[k] ? ease(q) : 1;
    const boxTop = Math.max(12, Math.min(292, y-48));
    const boxBottom = Math.min(408, boxTop+116);
    const body = ai.lines.map((line,i) =>
      `<tspan x="602" dy="${i===0?22:17}" font-size="13" font-weight="${i===0?700:400}">${line}</tspan>`
    ).join("");
    return list + `<g opacity="${reveal.toFixed(2)}">`
      + `<defs><marker id="ai-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#d97706"/></marker></defs>`
      + `<path d="M${Math.min(520,450)} ${y+29} C548 ${y+29},548 ${boxTop+46},580 ${boxTop+46}" fill="none" stroke="#d97706" stroke-width="3" marker-end="url(#ai-arrow)"/>`
      + `<rect x="590" y="${boxTop}" width="300" height="${boxBottom-boxTop}" rx="8" fill="#fff7ed" stroke="#d97706" stroke-width="2"/>`
      + `<text x="602" y="${boxTop}" font-size="15" fill="#9a3412"><tspan x="602" dy="18" font-weight="700">AI WATCH • 2026</tspan>${body}</text>`
      + `</g>`;
  }
  const sourcePopup = (links, note = "") => links.length
    ? `<details class="sources"><summary>Sources</summary><span class="sources-panel">${links.map(([label,url]) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`).join("")}${note ? `<span>${note}</span>` : ""}</span></details>`
    : "";
  const openAlexSources = [
    ["OpenAlex — works", "https://openalex.org/works"],
    ["OpenAlex API documentation", "https://docs.openalex.org/api-entities/works"]
  ];
  const millenniumSourceMarkup = sourcePopup(
    MP.map(([name,,link]) => [`${name} — Clay Mathematics Institute`, link]),
    "Status of 2026 AI announcements has not been independently verified."
  );
  const ERDOS_NOTE = "Each year is the publication year of the work that resolved the problem, from Tom Cunningham’s reviewed dataset or, for recent AI-assisted results, from the AI contributions wiki. "
    + (ERDOS.real ? "Problems without an identifiable year (" + fmt(ERDOS.undated) + ") are not shown, so " + ERDOS.y1 + " is likely undercounted. " : "")
    + "The data show when problems were solved, not why.";
  const erdosSourceMarkup = sourcePopup([
    ["Erdős Problems database", "https://www.erdosproblems.com"],
    ["teorth/erdosproblems", "https://github.com/teorth/erdosproblems"],
    ["Solution years — Tom Cunningham, ai-discovery-data", "https://github.com/tecunningham/ai-discovery-data/tree/main/problems/math-erdos"],
    ["AI contributions to Erdős problems", "https://github.com/teorth/erdosproblems/wiki/AI-contributions-to-Erd%C5%91s-problems"]
  ], ERDOS.real ? ERDOS_NOTE : "Illustrative placeholder data, not the live Erdős Problems database.");
  const STORIES = {
    millennium: { src:millenniumSourceMarkup, steps:[
      ["Seven problems, one prize each", "In 2000 the Clay Mathematics Institute listed seven problems, each with a one-million-dollar prize.", q => millennium(0,q)],
      ["One is solved", "The Poincaré Conjecture was solved by Grigori Perelman in 2002–2003; the Clay Prize was awarded in 2010, although Perelman declined it.", q => millennium(1,q)],
      ["Six remain open", "Each one is a goal for the next generation of mathematicians and, perhaps, their AI-assisted tools.", q => millennium(2,q)],
      ["AI watch: Riemann", "In 2026, AI-assisted work produced two Lean-formalized announcements. The claims still await general human acceptance.", q => millennium(3,q)],
      ["AI watch: Navier–Stokes", "AI-assisted announcements appeared in September and November 2026. Neither claim has been arbitrated or generally accepted.", q => millennium(4,q)],
      ["AI watch: Birch–Swinnerton-Dyer", "In December 2026, an AI-assisted Lean proof reportedly covered only the rank component of this problem; the complete conjecture remains open.", q => millennium(5,q)],
      ["AI watch: Yang–Mills", "An AI-assisted 2026 claim addressed existence of a 4D quantum theory, but the mass-gap requirement remains unresolved.", q => millennium(6,q)],
      ["AI watch: Hodge", "AI-assisted work in 2026 covered only special cases. Linked papers were also withdrawn, so the full Hodge Conjecture remains open.", q => millennium(7,q)],
      ["AI watch: P vs NP", "AI-era claims focused on weaker results such as VP ≠ VNP. There is no complete, independently verified P ≠ NP proof.", q => millennium(8,q)]
    ]},
    peer: { src:sourcePopup(openAlexSources, "Mathematics works also tagged AI; 2026 records may still be indexing."), steps:[
      ["Two decades of steady growth", `From ${fmt(at(DATA.ai,2000))} works in 2000 to ${fmt(at(DATA.ai,2019))} in 2019.`, q => lines([["",DATA.ai,RED]],2000,2026,32000,2000+19*q,"")],
      ["Then the curve bends", `${fmt(at(DATA.ai,2025))} works in 2025, ${fmt(at(DATA.ai,2026))} in 2026.`, q => lines([["",DATA.ai,RED]],2000,2026,32000,2019+7*q,"")],
      ["Has review kept up?", `Peer-reviewed share: ${at(DATA.peer,2019)}% in 2019, ${at(DATA.peer,2026)}% in 2026. Recent papers may still be under review.`, q => lines([["",DATA.peer,INK]],2019,2026,100,2019+7*q,"%")]
    ]},
    social: { src:sourcePopup(openAlexSources, "Country of an author affiliation, not necessarily where the research was conducted."), steps:[
    [
      "A shifting global map.",
      `<p>Scientific leadership in AI and mathematics is not static. Comparing author affiliations from 2019 to 2026 reveals just how quickly the balance of research output is moving. Established powerhouses are facing fierce competition from emerging hubs, new international collaborations are redrawing traditional borders, and the geography of innovation is shifting faster than ever before.</p><p>Yet, behind every dot on the map, every surging trendline, and every institutional affiliation, there are real people navigating a profound transformation. As the numbers accelerate and the global race heats up, a crucial perspective is missing from the data alone: <strong>how do mathematicians actually feel about all of this?</strong></p><p>To find out, we moved beyond the statistics—talking directly to researchers to hear their hopes, doubts, and firsthand experiences inside a field changing right beneath their feet.</p>`,
      () => ""
    ],
      ["Where research came from in 2019", `The first two countries held ${top2(1)}% of the top-10 total.`, q => countries(0, q)],
      ["The map shifts", "Follow each country from 2019 to 2026.", q => countries(q)],
      ["Who leads in 2026", `The same two countries hold ${top2(2)}% of the top-10 total.`, () => countries(1)],
      [
        "Volume is not proof",
        `<p>More papers and shifting centres of gravity tell us how much is being published. <strong>To see whether AI actually moves mathematics forward, we have to look at concrete results.</strong></p>`,
        () => ""
      ]
    ]},
    erdos: { src: erdosSourceMarkup, steps:[
      ["Erdős problems: a surge before the machines.", `Each Erdős problem recorded as solved becomes a dot, stacked in the year it was solved: ${fmt(ERDOS.problems.length)} dots between ${ERDOS.y0} and ${ERDOS.y1}. Hover over a dot to see which one.`, q => erdos(0,q)],
      [`The long rhythm · ${ERDOS.y0}–2022`, "For decades, Erdős’s problems fell slowly: a handful in a good year, rarely more than ten. Each solution was the work of a few mathematicians, often decades after the question was asked.", q => erdos(1,q)],
      ["The peak · 2024–2025", `Then something changed. In 2024, ${eN(2024)} problems were solved, then ${eN(2025)} in 2025: more than double any earlier year. In the cases we checked, the proofs came from mathematicians, in papers posted on arXiv. What changed was attention: the problems had been gathered in one public place, with a forum where anyone could discuss them.`, q => erdos(2,q)],
      ["The novelty · 2026", "Only in 2026 do AI systems enter the record, as with the disproof of the unit distance conjecture (#90), which also settled #92. The newest solutions are the hardest to date: many have no citation yet, so the last bars of the chart are probably an undercount.", q => erdos(3,q)],
      ["Progress did not wait for AI.", "Public problems, open discussion and curious people did a great deal on their own; the tools are a new chapter, not the whole book.", q => q < .6 ? erdos(4,q) : ""]
    ]}
  };

  /* BREAKTHROUGH chart */
  const MV = Object.fromEntries(DATA.glob);
  const TOT = window.TOTAL_WORKS ? Object.fromEntries(window.TOTAL_WORKS) : null;
  const COL = { lin:"#3b6ea5", exp:"#d98b00", poly:"#6a4c93" };
  const BX = yr => 80 + (yr-2000)/26*850, BY = (v,m) => 500 - v/m*440;
  const short = v => v>=1e6 ? (v/1e6).toFixed(1).replace(".0","")+"M" : v>=1e3 ? Math.round(v/1e3)+"k" : ""+v;
  const niceCeil = v => { const e = Math.pow(10, Math.floor(Math.log10(v))), m = v/e; return (m<=1?1:m<=2?2:m<=5?5:10)*e; };

  function polyfit(ys, d) {
    const n = d+1, A = Array.from({length:n}, () => new Array(n).fill(0)), r = new Array(n).fill(0);
    ys.forEach((y,x) => { const t = x/26; for (let i=0;i<n;i++) { r[i] += y*Math.pow(t,i); for (let j=0;j<n;j++) A[i][j] += Math.pow(t,i+j); } });
    for (let i=0;i<n;i++) {
      let m = i; for (let k=i+1;k<n;k++) if (Math.abs(A[k][i])>Math.abs(A[m][i])) m = k;
      [A[i],A[m]] = [A[m],A[i]]; [r[i],r[m]] = [r[m],r[i]];
      for (let k=i+1;k<n;k++) { const f = A[k][i]/A[i][i]; for (let j=i;j<n;j++) A[k][j] -= f*A[i][j]; r[k] -= f*r[i]; }
    }
    const c = new Array(n);
    for (let i=n-1;i>=0;i--) { let s = r[i]; for (let j=i+1;j<n;j++) s -= A[i][j]*c[j]; c[i] = s/A[i][i]; }
    return c;
  }
  const ev = (c,yr) => c.reduce((s,a,i) => s + a*Math.pow((yr-2000)/26, i), 0);
  const hist = []; for (let y=2000;y<=2025;y++) hist.push(MV[y]);
  const cLin = polyfit(hist.map(v=>v/1e5), 1), cExp = polyfit(hist.map(Math.log), 1);
  const cPoly = [2,3,4].map(d => polyfit(hist.map(v=>v/1e5), d));
  const MODEL = { lin: y => ev(cLin,y)*1e5, exp: y => Math.exp(ev(cExp,y)), poly: (d,y) => ev(cPoly[d-2],y)*1e5 };
  const mathFn = y => { const a = Math.floor(y); return lerp(MV[a], MV[Math.min(a+1,2026)], y-a); };
  const totFn  = y => { const a = Math.floor(y); return lerp(TOT[a], TOT[Math.min(a+1,2025)], y-a); };
  function curve(fn, x1, m, step) {
    const pts = []; let y = 2000;
    for (; y < x1; y += step) pts.push(BX(y).toFixed(1)+","+BY(fn(y),m).toFixed(1));
    pts.push(BX(x1).toFixed(1)+","+BY(fn(x1),m).toFixed(1));
    return pts.join(" ");
  }
  const pline = (pts,col,w,dash,op) => `<polyline fill="none" stroke="${col}" stroke-width="${w}" ${dash?'stroke-dasharray="9 7"':""} opacity="${op}" points="${pts}"/>`;
  const pdot = (y,v,m,col,op,r) => `<circle cx="${BX(y)}" cy="${BY(v,m)}" r="${r||7}" fill="${col}" opacity="${op}"/>`;
  function axes(m) {
    let s = `<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="${INK}"/></marker><marker id="ahr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="${RED}"/></marker><clipPath id="pc"><rect x="60" y="20" width="940" height="490"/></clipPath></defs>`;
    for (let i=0;i<=4;i++) {
      const y = BY(m*i/4, m), labelY = i===0 ? y-10 : y+5;
      s += `<path d="M80 ${y}H950" stroke="#8883"/><text x="70" y="${labelY}" text-anchor="end">${short(m*i/4)}</text>`;
    }
    for (let yr=2000; yr<=2025; yr+=5) s += `<text x="${BX(yr)}" y="532" text-anchor="middle">${yr}</text>`;
    return s + `<path d="M80 500H950" stroke="#888"/>`;
  }
  function note(tx, ty, px, py, txt, red, anc, op) {
    if (op <= .01) return "";
    const L = txt.split("|"), d = Math.hypot(px-tx, py-ty) || 1, ex = px-(px-tx)/d*10, ey = py-(py-ty)/d*10, c = red ? RED : INK;
    return `<g opacity="${op}"><line x1="${tx}" y1="${ty}" x2="${ex}" y2="${ey}" stroke="${c}" stroke-width="1.6" marker-end="url(#ah${red?"r":""})"/><text text-anchor="${anc}" style="fill:${c};font-weight:600">${L.map((l,i) => `<tspan x="${tx}" y="${ty-8-(L.length-1-i)*18}">${l}</tspan>`).join("")}</text></g>`;
  }
  function bigDraw(k, q) {
    const MM = 500000, has = !!TOT, e = ease(q);
    const tmax = has ? niceCeil(Math.max(...Object.entries(TOT).filter(e => +e[0] <= 2025).map(e => e[1]))) : MM;
    const v26 = MV[2026], v25 = MV[2025], pLin = MODEL.lin(2026), pExp = MODEL.exp(2026);
    let m = MM, title, text, g = "";
    const mathLine = op => pline(curve(mathFn, 2025, m, 1), RED, 4, 0, op);
    const end26 = (v,col,op) => pdot(2026, v, m, col, op);
    if (k === 0) {
      m = tmax; title = has ? "Science keeps growing" : "Mathematics publications";
      text = has ? "Every year more papers are published, across all fields of research. The trend is a steady climb." : "Total-works data not loaded yet: run fetch_total_works.py to show the global trend.";
      const fn = has ? totFn : mathFn, V = has ? TOT : MV, up = 2000+25*q;
      if (!has) m = MM;
      g = pline(curve(fn, up, m, 1), RED, 4, 0, 1) + pdot(up, fn(up), m, RED, 1)
        + note(BX(2000)+40, BY(V[2000],m)-70, BX(2000), BY(V[2000],m), `${fmt(V[2000])} papers|in 2000`, 0, "start", clamp((q-.1)/.2))
        + note(BX(2025)-130, BY(V[2025],m)-60, BX(2025), BY(V[2025],m), `${fmt(V[2025])} papers|in 2025`, 1, "end", clamp((q-.85)/.15));
    } else if (k === 1) {
      const s = has ? e : 1; m = has ? lerp(tmax, MM, s) : MM; title = "Zooming in on mathematics";
      text = "OpenAlex field 26. Mathematics is a small slice of science, and its curve behaves differently: after the 2020 peak it stays flat for years.";
      if (has) g += pline(curve(totFn, 2025, m, 1), GREY, 4, 0, 1-s);
      g += mathLine(s)
        + note(BX(2020)-60, BY(MV[2020],m)-70, BX(2020), BY(MV[2020],m), `${fmt(MV[2020])} in 2020|pandemic-era peak`, 0, "end", clamp((q-.5)/.3))
        + note(BX(2000)+40, BY(MV[2000],m)-60, BX(2000), BY(MV[2000],m), `${fmt(MV[2000])} in 2000`, 0, "start", clamp((q-.5)/.3));
    } else if (k === 2) {
      title = "Linear interpolation"; text = `Extend the straight-line trend of 2000–2025 and 2026 should land near ${fmt(Math.round(pLin))} papers.`;
      const up = 2000+26*e;
      g = mathLine(1) + pline(curve(MODEL.lin, up, m, 1), COL.lin, 3, 1, 1) + (q>.85 ? end26(pLin, COL.lin, 1) : "")
        + note(BX(2026)-40, BY(pLin,m)-90, BX(2026), BY(pLin,m), `Linear trend|≈ ${fmt(Math.round(pLin))}`, 0, "end", clamp((q-.8)/.2));
    } else if (k === 3) {
      title = "Exponential interpolation"; text = `Maybe growth compounds? An exponential fit predicts about ${fmt(Math.round(pExp))}.`;
      const up = 2000+26*e;
      g = mathLine(1) + pline(curve(MODEL.lin, 2026, m, 1), COL.lin, 3, 1, 1-e) + pline(curve(MODEL.exp, up, m, 1), COL.exp, 3, 1, 1)
        + (q>.85 ? end26(pExp, COL.exp, 1) : "")
        + note(BX(2026)-40, BY(pExp,m)-90, BX(2026), BY(pExp,m), `Exponential|≈ ${fmt(Math.round(pExp))}`, 0, "end", clamp((q-.8)/.2));
    } else {
      const s = q*2, i = Math.min(1, Math.floor(s)), t = ease(s-i), a = 2+i;
      const fn = y => lerp(MODEL.poly(a,y), MODEL.poly(a+1,y), t), deg = t<.5 ? a : a+1;
      if (k === 4) {
        title = "Searching for the right model"; text = "Polynomials of degree 2, 3, 4: the fit changes, but the forecast hardly moves, always around 250,000.";
        const op = ease(clamp(q*3));
        g = mathLine(1) + pline(curve(MODEL.exp, 2026, m, 1), COL.exp, 3, 1, 1-op) + pline(curve(fn, 2026, m, .5), COL.poly, 3, 1, op)
          + (op>.9 ? end26(fn(2026), COL.poly, 1) : "")
          + note(BX(2026)-40, BY(fn(2026),m)+90, BX(2026), BY(fn(2026),m), `Polynomial, degree ${deg}|≈ ${fmt(Math.round(fn(2026)))}`, 0, "end", ease(clamp((q-.2)/.3)));
      } else {
        const f4 = y => MODEL.poly(4,y), gone = 1-ease(clamp(q*2.5)), sp = ease(clamp((q-.25)/.45)), top = lerp(v25, v26, sp);
        const best = Math.max(pLin, pExp, f4(2026)), op = clamp((q-.7)/.3);
        title = "The real 2026";
        text = `None of the models saw it coming: ${fmt(v26)} papers, ${Math.round((v26/v25-1)*100)}% more than 2025—a boom confirming that AI had achieved a true breakthrough in mathematics.`;
        g = mathLine(1) + pline(curve(f4, 2026, m, .5), COL.poly, 3, 1, gone)
          + `<polyline fill="none" stroke="${RED}" stroke-width="6" stroke-linecap="round" points="${BX(2025)},${BY(v25,m)} ${BX(2026)},${BY(top,m)}"/>` + pdot(2026, top, m, RED, 1, 9)
          + note(BX(2026)-80, BY(v26,m)+4, BX(2026), BY(top,m), `${fmt(v26)} papers in 2026|+${Math.round((v26/v25-1)*100)}% in a single year`, 1, "end", op)
          + `<g opacity="${op}"><path d="M${BX(2026)-14} ${BY(best,m)}H${BX(2026)+14}" stroke="${INK}" stroke-width="2" stroke-dasharray="4 3"/></g>`
          + note(
              BX(2026) - 105, BY(best, m) - 35,
              BX(2026) - 12,  BY(best, m),
              `Best earlier forecast ≈ ${fmt(Math.round(best))}|the real value is ${Math.round((v26/best-1)*100)}% higher`,
              0, "end", op
            )
          + `<g opacity="${op}"><path d="M${BX(2022.9)} 500V440" stroke="${INK}" stroke-dasharray="4 3"/><text x="${BX(2022.9)-6}" y="455" text-anchor="end">ChatGPT, Nov 2022</text></g>`;
      }
    }
    return [title, text, axes(m) + `<g clip-path="url(#pc)">${g}</g>`];
  }

  STORIES.breakthrough = { src:sourcePopup(openAlexSources, "Mathematics works tagged with AI; trend lines are fitted to the annual counts."), steps:[
    [
      "PIPPO A steady climb, then 2026.",
      `<p>Scientific publishing has been growing across all disciplines for years, and mathematics is no exception. For a long time, this upward trend was driven by systemic and structural factors: the pressure of "publish or perish", the global expansion of research funding and PhD programs, and the rise of open-access platforms like arXiv that made sharing preprints faster than ever.</p><p><strong>It was a predictable, steady climb.</strong></p><h4 class="story-subhead">Then came 2026.</h4><p>The curve didn't just keep rising—it spiked. That sudden boom wasn't just another increment in the usual trend; it was the clear signal that <strong>AI had finally reached a true breakthrough</strong> in mathematical research.</p>`,
      () => ""
    ]
    ].concat([0,1,2,3,4,5].map(k => ["", "", q => { const [t,x,svg] = bigDraw(k,q); return [t,x,svg,"0 0 1000 560"]; }]), [
      [
        "But is this pace sustainable?",
        `<p>More papers to review, more computing power to run. <strong>Can we keep up, and at what cost?</strong></p>`,
        () => ""
      ]
    ]) };
  const sustainabilitySources = [
    ["OpenAI prompt totals (via Axios/TechCrunch)", "https://techcrunch.com/2025/07/21/chatgpt-users-send-2-5-billion-prompts-a-day/"],
    ["Similarweb traffic analysis", "https://aisearch.similarweb.com/blog/most-used-ai/"],
    ["Country traffic estimates (Visual Capitalist)", "https://www.visualcapitalist.com/top-countries-driving-chatgpt-traffic-in-2025/"],
    ["Energy per prompt (Sam Altman)", "https://blog.samaltman.com/the-gentle-singularity"],
    ["Map boundaries (Natural Earth)", "https://www.naturalearthdata.com/"]
  ];
  const mapSourceMarkup = sourcePopup(sustainabilitySources, "Country prompt counts are estimates, not provider data. Traffic is a proxy for prompts; app/API use is excluded, and only the top 10 traffic markets are mapped. Energy uses an illustrative 0.34 Wh per prompt.");
  const electricitySourceMarkup = sourcePopup([
    ["IEA — Electricity consumption by data centres", "https://www.iea.org/data-and-statistics/charts/electricity-consumption-by-data-centres-2020-2035"],
    ["IEA — Key questions on energy and AI", "https://www.iea.org/reports/key-questions-on-energy-and-ai/executive-summary"]
  ], "Global data-centre electricity includes non-AI workloads.");
  const publicationSourceMarkup = sourcePopup(openAlexSources, "Mathematics works (field 26) and peer-review records; 2026 may still be incomplete.");
  const countryMapSteps = [
    [
      "ChatGPT prompts by country · August 2025 estimate",
      "Estimated daily ChatGPT prompts and energy equivalent (0.34 Wh/prompt) across top-10 traffic markets.",
      () => chatgptTrafficMap(),
      mapSourceMarkup
    ]
  ];
  function mathPapersVsReviews(q) {
    const m = window.MATH_PEER_REVIEWS;
    if (!m || !m.papers || !m.reviews) return "";
    const max = Math.ceil(Math.max(...m.papers.map(d => d[1])) / 50000) * 50000;
    const legend =
      `<circle cx="95" cy="20" r="5" fill="${RED}"/>` + T(108, 25, "Mathematics papers (field 26)", "start", RED) +
      `<circle cx="95" cy="62" r="5" fill="${INK}"/>` + T(108, 67, "Peer-review records", "start", INK);
    return legend + lines([
      ["Published papers", m.papers, RED],
      ["Peer reviews", m.reviews, INK]
    ], 2000, 2026, max, 2000 + 26 * q, "", 84);
  }
  STORIES.sustainability = { src:publicationSourceMarkup, steps: [
    [
      "The hidden cost of acceleration.",
      `<p>Generating research faster sounds like an unambiguous win—until you look at the systems built to support it. A surge in AI-assisted papers does not just fill journals and preprint servers; it puts immense pressure on two already strained pillars: <strong>human verification</strong> and <strong>physical infrastructure</strong>.</p><p>On one side, mathematics relies on rigorous, time-consuming peer review. While AI can draft and suggest proofs in seconds, human referees are suddenly facing an unprecedented backlog of manuscripts that still require careful, line-by-line checking—increasing the risk of reviewer burnout and subtle errors slipping through.</p><p>On the other side, every breakthrough comes with a tangible energy bill. Training, running, and iterating on the models behind this boom demands massive amounts of compute, electricity, and water for cooling.</p><p>As the curve shoots upward, a critical question follows: <strong>how long can peer review and energy infrastructure keep up?</strong></p>`,
      () => "", publicationSourceMarkup
    ],
    ["Publications surge, peer review lags behind", "Mathematics papers (OpenAlex field 26) surged to 485,852 in 2026, while recorded peer reviews stayed flat at 2,474—showing that peer review did not experience the same boom.", q => mathPapersVsReviews(q), publicationSourceMarkup],
    ["Data-centre electricity, year by year", "IEA’s global series rises from 269 TWh in 2020 to 485 TWh in 2025. Its Base Case estimates 560 TWh for 2026 and 945 TWh for 2030. The totals cover all data-centre workloads, not AI alone.", q => dataCentreEnergy(q), electricitySourceMarkup],
    ...countryMapSteps,
    [
      "Who benefits, and who is left behind?",
      `<p>As AI reshapes how mathematics is written and powered, the next question is human: where is this research happening, who is leading it, <strong>how do the people affected feel?</strong></p>`,
      () => "", sourcePopup(openAlexSources, "Publication and affiliation data do not measure access or individual benefit.")
    ]
  ] };

  STORIES.results = { src:"", steps: [
    [
      "From paper counts to solved problems",
      `<p>More papers, faster preprints, and shifting centers of gravity tell us how much is being published—and where. They don't tell us if the field is actually advancing. In mathematics, quantity has never been the metric that matters; <strong>a thousand incremental notes do not equal a single theorem that reshapes our understanding.</strong></p><p>To see whether AI truly moves mathematics forward, we have to look past the noise of publication counts and examine concrete results. Is AI merely accelerating routine calculations and formalization, or is it genuinely uncovering novel proofs, solving long-standing conjectures, and opening new paths of inquiry?</p><p>It's time to move from quantity to quality—and put the real breakthroughs under the microscope.</p>`,
      () => "", resultsIntroSources
    ]
  ].concat(
    STORIES.millennium.steps.map(step => [...step, millenniumSourceMarkup]),
    STORIES.erdos.steps.map(step => [...step, erdosSourceMarkup]),
    [
      [
        "The benchmark ahead",
        `<p>AI has accelerated output and begun assisting with long-standing conjectures, yet the deepest problems still await proof. <strong>The story of AI in mathematics is only beginning.</strong></p>`,
        () => "", ""
      ]
    ]
  ) };

[
  "The benchmark ahead",
  '<p>AI has accelerated output and begun assisting with long-standing conjectures, yet the deepest problems still await proof. <strong>The story of AI in mathematics is only beginning.</strong></p>',
  () => "", ""
]ms", "More papers, faster preprints, and shifting centers of gravity tell us how much is being published—and where. They don't tell us if the field is actually advancing. In mathematics, quantity has never been the metric that matters; a thousand incremental notes do not equal a single theorem that reshapes our understanding. To see whether AI truly moves mathematics forward, we have to look past the noise of publication counts and examine concrete results. Is AI merely accelerating routine calculations and formalization, or is it genuinely uncovering novel proofs, solving long-standing conjectures, and opening new paths of inquiry? It's time to move from quantity to quality—and put the real breakthroughs under the microscope.", 
      () => "", resultsIntroSources]
  ].concat(
    STORIES.millennium.steps.map(step => [...step, millenniumSourceMarkup]),
    STORIES.erdos.steps.map(step => [...step, erdosSourceMarkup]),
    [
    ["The benchmark ahead", "AI has accelerated output and begun assisting with long-standing conjectures, yet the deepest problems still await proof. The story of AI in mathematics is only beginning.", () => "", ""]
  ]) };

  /* hero curve */
  (function () {
    const d = DATA.ai, max = 28000;
    const pts = d.map(([y,v]) => (y-2000)/26*1000 + " " + (300-v/max*300)).join(" L");
    document.querySelector(".curve .line").setAttribute("d", "M" + pts);
    document.querySelector(".curve .area").setAttribute("d", "M" + pts + " L1000 300 L0 300Z");
    const [year, v] = d[d.length-1], top = (1-v/max)*100;
    const dot = document.querySelector(".curve .dot"), label = document.querySelector(".curve .peak");
    dot.style.top = "calc(" + top + "% - 6px)";
    label.style.top = "calc(" + top + "% - 14px)";
    label.innerHTML = fmt(v) + " works in " + year + "<br>mathematics tagged AI";
  })();

  /* scrollytelling sections: only those with data-story */
  const countryMapTooltip = document.createElement("div");
  countryMapTooltip.className = "map-tooltip";
  countryMapTooltip.id = "country-map-tooltip";
  countryMapTooltip.setAttribute("role", "tooltip");
  countryMapTooltip.hidden = true;
  document.body.appendChild(countryMapTooltip);
  let countryTooltipPinned = false;
  const getCountryPath = target => target instanceof Element ? target.closest("path.country[data-tooltip]") : null;
  function showCountryTooltip(path, x, y) {
    countryMapTooltip.textContent = path.dataset.tooltip;
    countryMapTooltip.hidden = false;
    countryMapTooltip.style.left = "0px";
    countryMapTooltip.style.top = "0px";
    const rect = countryMapTooltip.getBoundingClientRect();
    countryMapTooltip.style.left = Math.max(8, Math.min(x + 12, window.innerWidth - rect.width - 8)) + "px";
    countryMapTooltip.style.top = Math.max(8, Math.min(y + 12, window.innerHeight - rect.height - 8)) + "px";
  }
  window.addEventListener("scroll", () => {
    countryTooltipPinned = false;
    countryMapTooltip.hidden = true;
  }, { passive: true });

  const items = Array.from(document.querySelectorAll(".slide[data-story]")).map((el,i) => {
    const story = STORIES[el.dataset.story];
    const stage = document.createElement("div"); stage.className = "stage";
    while (el.firstChild) stage.appendChild(el.firstChild);
    const box = document.createElement("div"); box.className = "story";
    box.innerHTML = `<div class="story-text"><h3></h3><p></p></div><svg viewBox="0 0 900 420" role="img"></svg><small>${story.src}</small>`;
    const svg = box.querySelector("svg");
    svg.addEventListener("pointerover", e => {
      const path = getCountryPath(e.target);
      if (!path) return;
      countryTooltipPinned = false;
      showCountryTooltip(path, e.clientX, e.clientY);
    });
    svg.addEventListener("pointermove", e => {
      if (countryMapTooltip.hidden || countryTooltipPinned) return;
      const path = getCountryPath(e.target);
      if (path) showCountryTooltip(path, e.clientX, e.clientY);
    });
    svg.addEventListener("pointerout", e => {
      if (!getCountryPath(e.target) || getCountryPath(e.relatedTarget) || countryTooltipPinned) return;
      countryMapTooltip.hidden = true;
    });
    svg.addEventListener("focusin", e => {
      const path = getCountryPath(e.target);
      if (!path) return;
      const rect = path.getBoundingClientRect();
      showCountryTooltip(path, rect.left + rect.width / 2, rect.top + rect.height / 2);
    });
    svg.addEventListener("focusout", e => {
      if (!getCountryPath(e.target) || getCountryPath(e.relatedTarget)) return;
      countryMapTooltip.hidden = true;
    });
    svg.addEventListener("click", e => {
      const path = getCountryPath(e.target);
      if (!path) return;
      const rect = path.getBoundingClientRect();
      countryTooltipPinned = true;
      showCountryTooltip(path, rect.left + rect.width / 2, rect.top + rect.height / 2);
    });
    stage.appendChild(box); el.appendChild(stage); el.classList.add("scrolly");
    el.style.setProperty("--h", (240 + story.steps.length*80) + "vh");
    return { el, story, box, seed:1.7+i*2.31, img:el.querySelector(".color-image"),
      fig:el.querySelector(".visual"), copy:el.querySelector(".copy"), inner:el.querySelector(".slide-inner"),
      dir: el.classList.contains("reverse") ? 1 : -1 };
  });

  const DROPS = [[.48,.52,0,1],[.18,.24,.12,.34],[.82,.30,.22,.38],[.24,.80,.30,.36],[.78,.76,.18,.42]];
  function clipFor(p, seed, w, h) {
    const diag = Math.hypot(w, h);
    return "path('" + DROPS.map(([x,y,start,size], k) => {
      const g = clamp((p - start) / (1 - start));
      if (!g) return "";
      const R = Math.pow(g, 1.5) * diag * size * .85, s = seed + k * 1.9, pts = [];
      for (let n = 0; n < 90; n++) {
        const a = n / 90 * Math.PI * 2;
        const r = R * (1 + .11*Math.sin(3*a+s) + .07*Math.sin(7*a+s*2.3+p*3) + .05*Math.sin(13*a+s*3.1) + .10*Math.pow(Math.max(0,Math.sin(9*a+s)),8));
        pts.push((x*w + Math.cos(a)*r).toFixed(1) + " " + (y*h + Math.sin(a)*r).toFixed(1));
      }
      return "M" + pts.join("L") + "Z";
    }).join("") + "')";
  }
  function apply(item, p) {
    const img = item.img;
    if (!img) return;
    if (reduce) { img.style.clipPath = "none"; return; }
    if (p >= 0.999) img.style.clipPath = "none";
    else if (p <= 0.001) img.style.clipPath = "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)";
    else img.style.clipPath = clipFor(p, item.seed, img.clientWidth, img.clientHeight);
  }
  const LAG = 50;
  function follow(item, target) {
    item.target = target;
    if (item.raf) return;
    let last = performance.now();
    item.raf = requestAnimationFrame(function frame(now) {
      const k = 1 - Math.exp(-Math.max(0, now - last) / LAG);
      last = now;
      item.cur = (item.cur || 0) + (item.target - (item.cur || 0)) * k;
      const done = Math.abs(item.target - item.cur) < .002;
      if (done) item.cur = item.target;
      apply(item, item.cur);
      item.raf = done ? 0 : requestAnimationFrame(frame);
    });
  }

  function update() {
    const vh = window.innerHeight;
    header.classList.toggle("is-scrolled", window.scrollY > 24);
    items.forEach(item => {
      const r = item.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) { follow(item, 0); return; }
      const still = flat.matches;
      const p = still ? 0 : clamp(-r.top / (r.height - vh));
      follow(item, clamp((vh * .5 - r.top) / vh));
      const out = ease((p-.04)/.08) * (1 - ease((p-.86)/.12));
      [[item.fig,item.dir],[item.copy,-item.dir]].forEach(([el,d]) => {
        el.style.transform = `translateX(${d*out*55}vw) scale(${1-out*.15})`;
        el.style.opacity = 1-out;
      });
      item.inner.style.visibility = out > .99 ? "hidden" : "";
      const show = still ? 1 : ease((p-.09)/.06) * (1 - ease((p-.82)/.08));
      item.box.style.opacity = still ? "" : show;
      item.box.style.visibility = show > .01 ? "visible" : "hidden";
      const N = item.story.steps.length, t = still ? N-.001 : clamp((p-.13)/.68) * (N-.001);
      const k = Math.floor(t), q = still ? 1 : clamp((t-k)/.75);
      let [title, text, draw, stepSource] = item.story.steps[k];
      let res = draw(q), vb = "0 0 900 420";
      if (Array.isArray(res)) [title, text, res, vb] = res;
      const stepFrac = t - k;
      const stepFade = still ? 1 : ease(clamp(stepFrac / .14)) * (k < N - 1 ? 1 - ease(clamp((stepFrac - .86) / .14)) : 1);
      const storyText = item.box.querySelector(".story-text");
      storyText.style.opacity = stepFade;
      const sourceEl = item.box.querySelector("small");
      sourceEl.style.opacity = stepFade;
      const sourceMarkup = stepSource || item.story.src;
      if (sourceEl.innerHTML !== sourceMarkup) sourceEl.innerHTML = sourceMarkup;
      const storyTitleEl = storyText.querySelector("h3");
      let storyBodyEl = storyText.querySelector(".story-body") || storyText.querySelector("p");
      storyTitleEl.innerHTML = title;
      if (/^\s*<p[\s>]/i.test(text)) {
        if (storyBodyEl.tagName !== "DIV") {
          const div = document.createElement("div");
          div.className = "story-body";
          storyBodyEl.replaceWith(div);
          storyBodyEl = div;
        }
        storyBodyEl.innerHTML = text;
      } else {
        if (storyBodyEl.tagName !== "P") {
          const pEl = document.createElement("p");
          storyBodyEl.replaceWith(pEl);
          storyBodyEl = pEl;
        }
        storyBodyEl.textContent = text;
      }
      const plainTitle = title.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const plainText = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const svg = item.box.querySelector("svg");
      svg.setAttribute("viewBox", vb);
      svg.setAttribute("aria-label", plainTitle + ". " + plainText);
      svg.innerHTML = res;
      svg.style.display = res ? "" : "none";
    });
  }

  let ticking = false;
  function requestUpdate() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; update(); });
  }
  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      const id = "#" + entry.target.id;
      railLinks.forEach(a => a.classList.toggle("is-active", a.getAttribute("href") === id));
    });
  }, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });
  document.querySelectorAll("main section").forEach(s => observer.observe(s));

  /* chart auto-completion on scroll */
  function getSectionMetrics(item) {
    const vh = window.innerHeight;
    const rect = item.el.getBoundingClientRect();
    const top = window.scrollY + rect.top;
    const span = Math.max(1, rect.height - vh);
    return { top, span };
  }
  function scrollYForT(item, t) {
    const { top, span } = getSectionMetrics(item);
    const N = item.story.steps.length;
    const p = 0.13 + (t / (N - 0.001)) * 0.68;
    return top + p * span;
  }
  function tForScrollY(item, scrollY) {
    const { top, span } = getSectionMetrics(item);
    const N = item.story.steps.length;
    const p = clamp((scrollY - top) / span);
    return clamp((p - 0.13) / 0.68) * (N - 0.001);
  }

  const chartSteps = [];
  items.forEach((item, itemIdx) => {
    item.story.steps.forEach(([, , draw], k) => {
      const r0 = draw(0), r1 = draw(1);
      const svg0 = Array.isArray(r0) ? r0[2] : r0;
      const svg1 = Array.isArray(r1) ? r1[2] : r1;
      if (!svg1) return;
      chartSteps.push({
        id: `${itemIdx}:${k}`,
        item,
        k,
        animated: svg0 !== svg1,
        completed: false
      });
    });
  });

  const getStartY = step => scrollYForT(step.item, step.k + 0.005);
  const getEndY = step => scrollYForT(step.item, step.k + 0.78);

  let isLocked = false;
  let activeStep = null;
  let lockScrollY = window.scrollY;
  let lockRaf = 0;
  let lastScrollY = window.scrollY;
  let isNavigating = false;
  let navTargetY = 0;
  let navTimer = 0;

  chartSteps.forEach(step => {
    if (lastScrollY >= getEndY(step) - 2) step.completed = true;
  });

  function instantScrollTo(y) {
    window.scrollTo({ top: y, behavior: "instant" });
  }

  function releaseLock() {
    if (lockRaf) {
      cancelAnimationFrame(lockRaf);
      lockRaf = 0;
    }
    isLocked = false;
    activeStep = null;
    document.documentElement.style.scrollBehavior = "";
  }

  function startAutoComplete(step, initialY) {
    if (flat.matches) return;
    releaseLock();
    isLocked = true;
    activeStep = step;
    document.documentElement.style.scrollBehavior = "auto";

    const startY = getStartY(step);
    const endY = getEndY(step);
    const clampedY = Math.max(startY, Math.min(initialY, startY + (endY - startY) * 0.12));
    const fromT = Math.max(step.k + 0.005, Math.min(tForScrollY(step.item, clampedY), step.k + 0.12));
    const toT = step.k + 0.78;
    const baseDuration = step.animated ? 1200 : 380;
    const remainingRatio = clamp((toT - fromT) / (0.78 - 0.005));
    const duration = Math.max(240, baseDuration * remainingRatio);

    lockScrollY = scrollYForT(step.item, fromT);
    instantScrollTo(lockScrollY);
    update();

    const startTime = performance.now();
    function frame(now) {
      if (!isLocked || activeStep !== step) return;
      const u = clamp((now - startTime) / duration);
      const shaped = 0.7 * u + 0.3 * ease(u);
      const curT = lerp(fromT, toT, shaped);
      lockScrollY = scrollYForT(step.item, curT);
      instantScrollTo(lockScrollY);
      update();

      if (u < 1) {
        lockRaf = requestAnimationFrame(frame);
      } else {
        step.completed = true;
        lastScrollY = lockScrollY;
        releaseLock();
      }
    }
    lockRaf = requestAnimationFrame(frame);
  }

  const SCROLL_KEYS = new Set(["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "]);
  window.addEventListener("wheel", e => {
    if (isLocked) { e.preventDefault(); return; }
    if (isNavigating) { isNavigating = false; clearTimeout(navTimer); }
  }, { passive: false });
  window.addEventListener("touchmove", e => {
    if (isLocked) { e.preventDefault(); return; }
    if (isNavigating) { isNavigating = false; clearTimeout(navTimer); }
  }, { passive: false });
  window.addEventListener("keydown", e => {
    if (isLocked && SCROLL_KEYS.has(e.key)) e.preventDefault();
  }, { passive: false });

  document.addEventListener("click", e => {
    const clickedElement = e.target instanceof Element ? e.target : null;
    if (!clickedElement || !clickedElement.closest("path.country[data-tooltip]")) {
      countryTooltipPinned = false;
      countryMapTooltip.hidden = true;
    }
    const clickedSource = clickedElement && clickedElement.closest(".sources");
    const clickedPanel = clickedElement && clickedElement.closest(".sources-panel");
    const clickedSummary = clickedElement && clickedElement.closest(".sources summary");
    document.querySelectorAll(".sources[open]").forEach(source => {
      if (source !== clickedSource || (clickedSource && !clickedPanel && !clickedSummary)) {
        source.open = false;
      }
    });

    const link = clickedElement && clickedElement.closest('a[href^="#"]');
    if (!link) return;
    const href = link.getAttribute("href");
    if (!href || href === "#") return;
    const anchorTarget = document.querySelector(href);
    if (!anchorTarget) return;

    releaseLock();
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const destY = Math.min(Math.max(0, window.scrollY + anchorTarget.getBoundingClientRect().top), maxScroll);
    chartSteps.forEach(step => {
      step.completed = getEndY(step) <= destY + 2;
    });
    isNavigating = true;
    navTargetY = destY;
    lastScrollY = destY;
    clearTimeout(navTimer);
    navTimer = setTimeout(() => {
      isNavigating = false;
      lastScrollY = window.scrollY;
    }, 1500);
  });

  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    countryTooltipPinned = false;
    countryMapTooltip.hidden = true;
    document.querySelectorAll(".sources[open]").forEach(source => {
      source.open = false;
    });
  });

  function onScroll() {
    if (flat.matches) {
      lastScrollY = window.scrollY;
      requestUpdate();
      return;
    }
    if (isLocked) {
      if (Math.abs(window.scrollY - lockScrollY) > 1) {
        instantScrollTo(lockScrollY);
      }
      requestUpdate();
      return;
    }
    const curY = window.scrollY;
    if (isNavigating) {
      lastScrollY = curY;
      if (Math.abs(curY - navTargetY) <= 3) {
        isNavigating = false;
        clearTimeout(navTimer);
      }
      requestUpdate();
      return;
    }

    if (curY < lastScrollY) {
      chartSteps.forEach(step => {
        if (curY < getStartY(step) - 30) step.completed = false;
      });
      lastScrollY = curY;
      requestUpdate();
      return;
    }

    if (curY > lastScrollY) {
      const nextStep = chartSteps.find(step =>
        !step.completed &&
        curY >= getStartY(step) &&
        lastScrollY < getEndY(step)
      );
      if (nextStep) {
        startAutoComplete(nextStep, curY);
        return;
      }
    }

    lastScrollY = curY;
    requestUpdate();
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    if (!isLocked) lastScrollY = window.scrollY;
    requestUpdate();
  });
  update();
})();