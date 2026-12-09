globalThis.PmoProjectRegisters = {
  'product-support': 'Product Support',
  'project-managers': 'Project Managers',
  modalities: 'Modalities',
  vendors: 'Vendors',
  applications: 'Applications',
  'it-security': 'IT Security',
  cfs: 'CFS',
  lvc: 'LVC',
  networks: 'Networks',
  telecom: 'Telecom'
};

globalThis.PmoLvcFields = {
  cablingStatus: ['LVC Cabling Status', ['Not Started', 'In Progress', 'Delay', 'Completed']],
  itCloset: ['IT Closet', ['New Closet', 'Re-Purpose']],
  poNumber: ['PO#', 'text'],
  cadDrawingsProvided: ['CADs Drawings Provided to LVC', 'yesNo'],
  tc701sProvided: ['TC 701s provided by LVC', 'yesNo'],
  priority: ['Priority', 'text'],
  plannedStartDate: ['Planned Start Date', 'date'],
  plannedEndDate: ['Planned End Date', 'date'],
  floorPlanShared: ['Floor Plan Shared', 'yesNo'],
  coiRequired: ['COI Required', 'yesNo'],
  coiSubmitted: ['COI Submitted', 'yesNo'],
  coiApproved: ['COI Approved', 'yesNo'],
  initialWalkthroughDate: ['Initial Walkthrough Date', 'date'],
  conceptualQuoteObtained: ['Conceptual Quote Obtained', 'yesNo'],
  inHouseStatus: ['In House Status', 'text'],
  finalQuoteObtained: ['Final Quote Obtained', 'yesNo'],
  poSubmitted: ['PO Submitted', 'yesNo'],
  erid: ['ERID', 'text'],
  poReceivedDate: ['PO Received Date', 'date'],
  vendorWalkthroughDate: ['Vendor Walkthrough Date', 'date'],
  networkEnclosureRequired: ['Network Enclosure Required', 'yesNo'],
  multipleClosets: ['Multiple Closets', 'yesNo'],
  singles: ['Number of Singles (AP/Kronos)', 'number'],
  duals: ['Number of Duals', 'number'],
  fiberPairs: ['Number of Fiber Pairs', 'number'],
  kronosBracketProvided: ['Kronos Bracket Provided', 'yesNo'],
  apsProvidedForMounting: ['APs Provided for Mounting', 'yesNo'],
  vendorAsBuiltReceived: ['Vendor As-Built Received', 'yesNo']
};

globalThis.pmoLvcChoices = type => type === 'yesNo' ? ['Yes', 'No'] : Array.isArray(type) ? type : null;

function lvcRegisterTable(entries, editable) {
  const fields = Object.entries(PmoLvcFields);
  const headers = fields.map(([, [label]]) => `<th scope="col">${esc(label)}</th>`).join('');
  const rows = entries.map(entry => `<tr>
    <th scope="row">${editable ? `<button class="text-button" data-edit-section-entry="${esc(entry.id)}">${esc(entry.name)}</button>` : esc(entry.name)}
    ${entry.owner ? `<small>${esc(entry.owner)}</small>` : ''}</th>
    ${fields.map(([key]) => `<td>${esc(entry.lvc?.[key] ?? '—')}</td>`).join('')}
    <td class="lvc-notes">${esc(entry.description || '—')}</td>
  </tr>`).join('');
  return `<div class="table-scroll lvc-table-scroll" tabindex="0" role="region" aria-label="LVC entries">
    <table class="lvc-table"><thead><tr><th scope="col">Name</th>${headers}<th scope="col">Notes</th></tr></thead>
    <tbody>${rows || `<tr><td class="empty" colspan="${fields.length + 2}">No entries yet.</td></tr>`}</tbody></table>
  </div>`;
}

function lvcFormFields(entry) {
  return Object.entries(PmoLvcFields).map(([key, [label, type]]) => {
    const value = entry?.lvc?.[key] ?? '';
    const choices = pmoLvcChoices(type);
    if (choices) return `<label>${esc(label)}<select name="${key}" aria-label="${esc(label)}">${options([{id:'',name:'—'}, ...choices], value)}</select></label>`;
    if (type === 'number') return `<label>${esc(label)}<input name="${key}" type="number" min="0" step="1" value="${esc(value)}"></label>`;
    return field(label, key, value, type);
  }).join('');
}

function projectSectionRegister(project, section) {
  const title = PmoProjectRegisters[section];
  const entries = state.projectSectionEntries.filter(entry => entry.projectId === project.id && entry.section === section);
  const editable = identity.role !== 'viewer' && project.status !== 'Closed';
  const rows = entries.map(entry => `<article class="project-record">
    ${editable ? `<button class="text-button" data-edit-section-entry="${esc(entry.id)}">${esc(entry.name)}</button>` : `<strong>${esc(entry.name)}</strong>`}
    ${entry.owner ? `<small>${esc(entry.owner)}</small>` : ''}
    ${entry.description ? `<p>${esc(entry.description)}</p>` : ''}
  </article>`).join('');
  return `<section class="panel padded" id="project-section-register" data-section="${section}" aria-labelledby="project-section-title">
    <div class="section-heading"><h2 id="project-section-title">${title}</h2>${editable ? '<button class="primary" id="add-section-entry">＋ Add entry</button>' : ''}</div>
    ${section === 'lvc' ? lvcRegisterTable(entries, editable) : rows || '<p class="empty">No entries yet.</p>'}
  </section>`;
}

function bindProjectSectionRegister() {
  const register = $('#project-section-register');
  if (!register) return;
  const section = register.dataset.section;
  const projectId = selected;
  const add = $('#add-section-entry');
  if (add) add.onclick = () => projectSectionEntryForm(projectId, section);
  register.querySelectorAll('[data-edit-section-entry]').forEach(button => {
    button.onclick = () => projectSectionEntryForm(projectId, section, state.projectSectionEntries.find(entry => entry.id === button.dataset.editSectionEntry));
  });
  const active = $('.project-section-links [aria-current="page"]');
  const links = active.parentElement;
  links.scrollLeft += Math.max(0, active.getBoundingClientRect().right - links.getBoundingClientRect().right);
}

function projectSectionEntryForm(projectId, section, entry) {
  const dialog = $('#modal');
  dialog.innerHTML = `<form id="project-section-entry-form">
    <div class="modal-heading"><div><div class="eyebrow">${PmoProjectRegisters[section]}</div><h2>${entry ? 'Edit entry' : 'New entry'}</h2></div></div>
    ${field('Name', 'name', entry?.name, 'text', true)}
    ${field('Owner or contact', 'owner', entry?.owner)}
    ${section === 'lvc' ? `<div class="form-grid">${lvcFormFields(entry)}</div>` : ''}
    <label>Notes<textarea name="description" aria-label="Notes" rows="4" maxlength="10000">${esc(entry?.description)}</textarea></label>
    <p class="form-error" role="alert"></p>
    <div class="modal-footer"><button class="button" type="button" id="cancel-section-entry">Cancel</button><button class="primary" type="submit">Save entry</button></div>
  </form>`;
  dialog.showModal();
  $('#cancel-section-entry').onclick = () => dialog.close();
  $('#project-section-entry-form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    const data = Object.fromEntries(new FormData(form));
    if (section === 'lvc') {
      data.lvc = {};
      for (const key of Object.keys(PmoLvcFields)) {
        data.lvc[key] = data[key];
        delete data[key];
      }
    }
    submit.disabled = true;
    try {
      await api('projectSectionEntries' + (entry ? '/' + encodeURIComponent(entry.id) : ''), entry ? 'PATCH' : 'POST',
        entry ? {...data, revision: entry.revision} : {...data, projectId, section});
      dialog.close();
      await load();
      toast('Entry saved');
    } catch (error) {
      form.querySelector('.form-error').textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
}
