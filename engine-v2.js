// ============================================================
// ANALYSIS ENGINE
// ============================================================

function analyzeData(providers, services, data, countryCount) {
  var results = [];
  for (var si = 0; si < services.length; si++) {
    var svc = services[si];
    var row = { service: svc, countries: [] };
    for (var ci = 0; ci < countryCount; ci++) {
      var yCount = 0, nCount = 0, blankCount = 0;
      for (var pi = 0; pi < providers.length; pi++) {
        var prov = providers[pi];
        var provData = data[prov];
        if (!provData || !provData[svc.code]) { blankCount++; continue; }
        var val = provData[svc.code][ci];
        if (val === 'Y' || val === 'YC') yCount++;
        else if (val === 'N') nCount++;
        else blankCount++;
      }
      var total = providers.length;
      row.countries.push({
        yPct: Math.round((yCount / total) * 100),
        nPct: Math.round((nCount / total) * 100),
        blankPct: Math.round((blankCount / total) * 100),
        yCount: yCount, nCount: nCount, blankCount: blankCount, total: total
      });
    }
    results.push(row);
  }
  return results;
}

function getCellClass(pct) {
  if (pct >= 75) return 'high';
  if (pct >= 50) return 'medium';
  if (pct >= 25) return 'low';
  if (pct > 0) return 'very-low';
  return 'none';
}

function renderTable(results, countryCodes, containerId) {
  var container = document.getElementById(containerId);
  var groups = {};
  for (var i = 0; i < results.length; i++) {
    var r = results[i];
    var type = r.service.type;
    if (!groups[type]) groups[type] = [];
    groups[type].push(r);
  }
  var html = '';
  var types = Object.keys(groups);
  for (var ti = 0; ti < types.length; ti++) {
    var type = types[ti];
    var rows = groups[type];
    html += '<div class="category-group"><div class="category-header">' + type + '</div>';
    html += '<table class="coverage-table"><thead><tr><th>Service Component</th>';
    for (var ci = 0; ci < countryCodes.length; ci++) {
      html += '<th>' + countryCodes[ci] + '</th>';
    }
    html += '</tr></thead><tbody>';
    for (var ri = 0; ri < rows.length; ri++) {
      var row = rows[ri];
      html += '<tr><td>' + row.service.name + '</td>';
      for (var ci2 = 0; ci2 < row.countries.length; ci2++) {
        var c = row.countries[ci2];
        var isNA = false;
        if (containerId === 'vat-section' && typeof VAT_NOT_APPLICABLE !== 'undefined') {
          var naList = VAT_NOT_APPLICABLE[row.service.code];
          if (naList && naList.indexOf(ci2) !== -1) isNA = true;
        }
        if (containerId === 'epr-section' && typeof EPR_NOT_APPLICABLE !== 'undefined') {
          var naList2 = EPR_NOT_APPLICABLE[row.service.code];
          if (naList2 && naList2.indexOf(ci2) !== -1) isNA = true;
        }
        if (isNA) {
          html += '<td><div class="tooltip"><span class="cell na-cell">N/A</span>';
          html += '<span class="tooltip-text">Not Applicable - provider comments indicate this service is not required for this country</span>';
          html += '</div></td>';
        } else {
          var cls = getCellClass(c.yPct);
          html += '<td><div class="tooltip"><span class="cell ' + cls + '">' + c.yPct + '%</span>';
          html += '<span class="tooltip-text">Yes: ' + c.yCount + '/' + c.total + ' (' + c.yPct + '%) | No: ' + c.nCount + ' (' + c.nPct + '%) | Blank: ' + c.blankCount + ' (' + c.blankPct + '%)</span>';
          html += '</div></td>';
        }
      }
      html += '</tr>';
    }
    html += '</tbody></table></div>';
  }
  container.innerHTML = html;
}

function renderSummary() {
  var container = document.getElementById('summary-section');
  var vatResults = analyzeData(VAT_PROVIDERS, VAT_SERVICES, VAT_DATA, 12);
  var eprResults = analyzeData(EPR_PROVIDERS, EPR_SERVICES, EPR_DATA, 9);

  function getStats(results) {
    var highVar = [], lowCov = [], universal = [];
    for (var i = 0; i < results.length; i++) {
      var r = results[i];
      var pcts = r.countries.map(function(c) { return c.yPct; });
      var sum = 0; for (var j = 0; j < pcts.length; j++) sum += pcts[j];
      var avg = sum / pcts.length;
      var max = Math.max.apply(null, pcts);
      var min = Math.min.apply(null, pcts);
      var variance = max - min;
      if (variance >= 50) highVar.push({name: r.service.name, variance: variance, avg: Math.round(avg)});
      if (avg < 30) lowCov.push({name: r.service.name, avg: Math.round(avg)});
      if (avg >= 90) universal.push({name: r.service.name, avg: Math.round(avg)});
    }
    return {highVar: highVar, lowCov: lowCov, universal: universal};
  }

  var vatStats = getStats(vatResults);
  var eprStats = getStats(eprResults);

  var html = '<h2 class="section-title">Key Insights and Variance Analysis</h2>';
  html += '<p class="section-subtitle">Identifying where provider coverage varies most to inform UI display decisions</p>';
  html += '<div class="insight-cards">';

  html += '<div class="insight-card"><h3>VAT: Universal Services (avg 90%+)</h3>';
  html += '<div class="metric">' + vatStats.universal.length + '</div>';
  html += '<div class="metric-label">services with near-universal coverage</div><ul style="margin-top:8px;font-size:12px;color:#475569;">';
  for (var i = 0; i < Math.min(vatStats.universal.length, 8); i++) html += '<li>' + vatStats.universal[i].name + ' (' + vatStats.universal[i].avg + '%)</li>';
  html += '</ul></div>';

  html += '<div class="insight-card"><h3>VAT: High Variance (spread 50pp+)</h3>';
  html += '<div class="metric">' + vatStats.highVar.length + '</div>';
  html += '<div class="metric-label">services with significant country variance</div><ul style="margin-top:8px;font-size:12px;color:#475569;">';
  for (var i = 0; i < Math.min(vatStats.highVar.length, 8); i++) html += '<li>' + vatStats.highVar[i].name + ' (spread: ' + vatStats.highVar[i].variance + 'pp, avg: ' + vatStats.highVar[i].avg + '%)</li>';
  html += '</ul></div>';

  html += '<div class="insight-card"><h3>VAT: Low Coverage (avg below 30%)</h3>';
  html += '<div class="metric">' + vatStats.lowCov.length + '</div>';
  html += '<div class="metric-label">services rarely offered</div><ul style="margin-top:8px;font-size:12px;color:#475569;">';
  for (var i = 0; i < Math.min(vatStats.lowCov.length, 8); i++) html += '<li>' + vatStats.lowCov[i].name + ' (' + vatStats.lowCov[i].avg + '%)</li>';
  html += '</ul></div>';

  html += '<div class="insight-card"><h3>EPR: Universal Services (avg 90%+)</h3>';
  html += '<div class="metric">' + eprStats.universal.length + '</div>';
  html += '<div class="metric-label">services with near-universal coverage</div><ul style="margin-top:8px;font-size:12px;color:#475569;">';
  for (var i = 0; i < Math.min(eprStats.universal.length, 8); i++) html += '<li>' + eprStats.universal[i].name + ' (' + eprStats.universal[i].avg + '%)</li>';
  html += '</ul></div>';

  html += '<div class="insight-card"><h3>EPR: High Variance (spread 40pp+)</h3>';
  html += '<div class="metric">' + eprStats.highVar.length + '</div>';
  html += '<div class="metric-label">services with significant country variance</div><ul style="margin-top:8px;font-size:12px;color:#475569;">';
  for (var i = 0; i < Math.min(eprStats.highVar.length, 8); i++) html += '<li>' + eprStats.highVar[i].name + ' (spread: ' + eprStats.highVar[i].variance + 'pp, avg: ' + eprStats.highVar[i].avg + '%)</li>';
  html += '</ul></div>';

  html += '<div class="insight-card"><h3>EPR: Low Coverage (avg below 30%)</h3>';
  html += '<div class="metric">' + eprStats.lowCov.length + '</div>';
  html += '<div class="metric-label">services rarely offered</div><ul style="margin-top:8px;font-size:12px;color:#475569;">';
  for (var i = 0; i < Math.min(eprStats.lowCov.length, 8); i++) html += '<li>' + eprStats.lowCov[i].name + ' (' + eprStats.lowCov[i].avg + '%)</li>';
  html += '</ul></div>';
  html += '</div>';

  html += '<h2 class="section-title" style="margin-top:32px;">Product UI Recommendations</h2>';
  html += '<div class="insight-cards">';
  html += '<div class="insight-card" style="grid-column: span 2;"><h3>Display Strategy Based on Variance</h3>';
  html += '<table class="coverage-table" style="margin-top:12px;"><thead><tr><th style="text-align:left">Variance Level</th><th>Coverage Range</th><th style="text-align:left">Recommended UI Treatment</th></tr></thead><tbody>';
  html += '<tr><td><span class="cell high">Universal</span></td><td>90%+ providers offer it</td><td style="text-align:left">Show as <strong>included by default</strong>. No need to highlight per-provider.</td></tr>';
  html += '<tr><td><span class="cell medium">High Coverage</span></td><td>50-89% providers</td><td style="text-align:left">Show as <strong>commonly included</strong>. Flag providers who do NOT offer it.</td></tr>';
  html += '<tr><td><span class="cell low">Variable</span></td><td>25-49% providers</td><td style="text-align:left">Show as <strong>optional/add-on</strong>. Display per-provider availability clearly.</td></tr>';
  html += '<tr><td><span class="cell very-low">Rare</span></td><td>Below 25% providers</td><td style="text-align:left">Show as <strong>specialty service</strong>. Only display for providers who offer it.</td></tr>';
  html += '</tbody></table></div></div>';

  container.innerHTML = html;
}

// ============================================================
// INITIALIZATION
// ============================================================
document.addEventListener('DOMContentLoaded', function() {
  var vatResults = analyzeData(VAT_PROVIDERS, VAT_SERVICES, VAT_DATA, 12);
  renderTable(vatResults, VAT_CC, 'vat-section');

  var eprResults = analyzeData(EPR_PROVIDERS, EPR_SERVICES, EPR_DATA, 9);
  renderTable(eprResults, EPR_CC, 'epr-section');

  renderSummary();

  var tabs = document.querySelectorAll('.tab');
  for (var i = 0; i < tabs.length; i++) {
    tabs[i].addEventListener('click', function() {
      var allTabs = document.querySelectorAll('.tab');
      var allSections = document.querySelectorAll('.section');
      for (var j = 0; j < allTabs.length; j++) allTabs[j].classList.remove('active');
      for (var j = 0; j < allSections.length; j++) allSections[j].classList.remove('active');
      this.classList.add('active');
      document.getElementById(this.getAttribute('data-tab') + '-section').classList.add('active');
    });
  }
});
