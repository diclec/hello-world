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
  telecom: 'Telecom',
  'it-closet-assessment': 'IT Closet Assessment'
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

globalThis.PmoClosetAssessmentGroups = {
  'Assessment and location': {
    assessmentDate: ['Assessment Date', 'date'],
    assessorName: ['Assessor Name', 'text'],
    assessorEmail: ['Assessor Email', 'email'],
    practiceName: ['Practice Name', 'text'],
    practiceAddress: ['Practice Address', 'text'],
    specialty: ['Specialty', 'text'],
    closetType: ['IT Closet Type', ['MDF', 'IDF']],
    floor: ['Floor', 'text'],
    suite: ['Suite #', 'text'],
    room: ['Room #', 'text'],
    comments: ['Comments', 'textarea']
  },
  'Rack, dimensions and cooling': {
    rackType: ['Rack Type', ['Cabinet', '2 Pole', '4 Post', 'Drop-In']],
    rackQuantity: ['Rack Quantity', 'text'],
    rackUnits: ['Rack Units Available When Empty', 'text'],
    grounded: ['Racks Grounded to a Central Busbar', 'yesNo'],
    width: ['Closet Width (include units)', 'text'],
    length: ['Closet Length (include units)', 'text'],
    height: ['Closet Height (include units)', 'text'],
    dedicatedCooling: ['Dedicated Cooling Exists', 'yesNo'],
    coolingType: ['Cooling Type', ['Split', 'Building AC', 'Other']],
    otherCooling: ['Other Cooling Details', 'text']
  },
  'Power receptacles': {
    l520Available: ['NEMA L5-20R Available', 'yesNo'],
    l520Quantity: ['NEMA L5-20R Quantity', 'number'],
    l520Locations: ['NEMA L5-20R Locations', 'text'],
    five20Available: ['NEMA 5-20R Available', 'yesNo'],
    five20Quantity: ['NEMA 5-20R Quantity', 'number'],
    five20Locations: ['NEMA 5-20R Locations', 'text']
  },
  'Condition and remediation': {
    fireRatedPlywood: ['Fire-Rated Plywood on Walls', 'yesNo'],
    wallSpace: ['Wall Space Available for Equipment Mounting', 'yesNo'],
    wallSpaceAmount: ['Approximate Mounting Space (include units)', 'text'],
    condition: ['Closet Condition', 'textarea'],
    remediationRequired: ['Remediation Required Before Use', 'yesNo'],
    remediationNotes: ['Remediation Details', 'textarea']
  }
};

globalThis.PmoClosetAssessmentFields = Object.assign({}, ...Object.values(PmoClosetAssessmentGroups));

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

function registerFormFields(fields, values, readOnly = false) {
  return Object.entries(fields).map(([key, [label, type]]) => {
    const value = values?.[key] ?? '';
    if (readOnly) return `<div class="closet-assessment-value"><strong>${esc(label)}</strong><div>${esc(value === '' ? '—' : value)}</div></div>`;
    if (type === 'textarea') return `<label>${esc(label)}<textarea name="${key}" aria-label="${esc(label)}" rows="3" maxlength="10000">${esc(value)}</textarea></label>`;
    const choices = pmoLvcChoices(type);
    if (choices) return `<label>${esc(label)}<select name="${key}" aria-label="${esc(label)}">${options([{id:'',name:'—'}, ...choices], value)}</select></label>`;
    if (type === 'number') return `<label>${esc(label)}<input name="${key}" type="number" min="0" step="1" value="${esc(value)}"></label>`;
    return field(label, key, value, type, key === 'practiceName');
  }).join('');
}

function projectSectionRegister(project, section) {
  const title = PmoProjectRegisters[section];
  const entries = state.projectSectionEntries.filter(entry => entry.projectId === project.id && entry.section === section);
  const editable = identity.role !== 'viewer' && project.status !== 'Closed';
  const assessment = section === 'it-closet-assessment';
  const rows = entries.map(entry => `<article class="project-record">
    ${editable || assessment ? `<button class="text-button" data-edit-section-entry="${esc(entry.id)}">${esc(entry.name)}</button>` : `<strong>${esc(entry.name)}</strong>`}
    ${assessment && entry.assessment?.assessmentDate ? `<small>${esc(entry.assessment.assessmentDate)}</small>` : ''}
    ${entry.owner ? `<small>${esc(entry.owner)}</small>` : ''}
    ${entry.description ? `<p>${esc(entry.description)}</p>` : ''}
  </article>`).join('');
  return `<section class="panel padded" id="project-section-register" data-section="${section}" aria-labelledby="project-section-title">
    <div class="section-heading"><h2 id="project-section-title">${title}</h2>${editable ? `<button class="primary" id="add-section-entry">＋ ${assessment ? 'New assessment' : 'Add entry'}</button>` : ''}</div>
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
  document.querySelectorAll('.project-subsection-links .active').forEach(active => {
    const links = active.parentElement;
    links.scrollLeft += Math.max(0, active.getBoundingClientRect().right - links.getBoundingClientRect().right);
  });
}

function closetAssessmentWorksheet(values, readOnly) {
  const renderFields = keys => registerFormFields(
    Object.fromEntries(keys.map(key => [key, PmoClosetAssessmentFields[key]])), values, readOnly
  );
  const blocks = [
    [
      ['assessorName', 'assessorEmail'],
      ['practiceName'],
      ['practiceAddress'],
      ['specialty'],
      ['closetType', 'floor', 'suite', 'room'],
      ['comments']
    ],
    [
      ['rackType', 'rackQuantity'],
      ['rackUnits'],
      ['grounded'],
      ['width', 'length', 'height'],
      ['dedicatedCooling', 'coolingType', 'otherCooling']
    ],
    [
      ['l520Available', 'l520Quantity'],
      ['l520Locations'],
      ['five20Available', 'five20Quantity'],
      ['five20Locations']
    ],
    [
      ['fireRatedPlywood'],
      ['wallSpace'],
      ['wallSpaceAmount'],
      ['condition'],
      ['remediationRequired'],
      ['remediationNotes']
    ]
  ];
  return `<div class="closet-worksheet-heading">
    <h2>Legacy IT Closet Assessment</h2>
    ${renderFields(['assessmentDate'])}
  </div>
  ${blocks.map((rows, index) => `<div class="closet-worksheet-block" role="group" aria-label="${Object.keys(PmoClosetAssessmentGroups)[index]}">
    ${rows.map(keys => `<div class="closet-worksheet-row">${renderFields(keys)}</div>`).join('')}
  </div>`).join('')}
  <p class="closet-worksheet-reminder">Please remember to take still photos of each closet from multiple angles.</p>`;
}

function bindAssessmentRemoval(dialog, entry) {
  const remove = dialog.querySelector('#remove-assessment');
  const footer = remove.parentElement;
  const submit = footer.querySelector('[type="submit"]');
  const confirmation = dialog.querySelector('#assessment-removal');
  const cancel = confirmation.querySelector('#cancel-assessment-removal');
  const confirm = confirmation.querySelector('#confirm-assessment-removal');
  const errorMessage = dialog.querySelector('.form-error');

  remove.onclick = () => {
    if (submit.disabled) return;
    submit.disabled = true;
    footer.style.display = 'none';
    errorMessage.textContent = '';
    confirmation.hidden = false;
    cancel.focus();
  };
  cancel.onclick = () => {
    confirmation.hidden = true;
    footer.style.display = '';
    submit.disabled = false;
    errorMessage.textContent = '';
    remove.focus();
  };
  confirm.onclick = async () => {
    confirm.disabled = cancel.disabled = true;
    try {
      await api('projectSectionEntries/' + encodeURIComponent(entry.id), 'DELETE', {revision: entry.revision});
      dialog.close();
      await load();
      toast('Assessment removed');
    } catch (error) {
      errorMessage.textContent = error.message;
    } finally {
      confirm.disabled = cancel.disabled = false;
    }
  };
}

function projectSectionEntryForm(projectId, section, entry) {
  const dialog = $('#modal');
  const assessment = section === 'it-closet-assessment';
  const readOnly = assessment && (identity.role === 'viewer' || state.projects.find(project => project.id === projectId)?.status === 'Closed');
  const removable = assessment && entry && !readOnly;
  dialog.innerHTML = `<form id="project-section-entry-form"${assessment ? ' class="closet-worksheet" aria-label="Legacy IT Closet Assessment"' : ''}>
    ${assessment ? closetAssessmentWorksheet(entry?.assessment, readOnly) : `
    <div class="modal-heading"><div><div class="eyebrow">${PmoProjectRegisters[section]}</div><h2>${entry ? 'Edit entry' : 'New entry'}</h2></div></div>
    ${field('Name', 'name', entry?.name, 'text', true)}
    ${field('Owner or contact', 'owner', entry?.owner)}
    ${section === 'lvc' ? `<div class="form-grid">${registerFormFields(PmoLvcFields, entry?.lvc)}</div>` : ''}
    <label>Notes<textarea name="description" aria-label="Notes" rows="4" maxlength="10000">${esc(entry?.description)}</textarea></label>`}
    <p class="form-error" role="alert"></p>
    <div class="modal-footer">${removable ? '<button class="danger" type="button" id="remove-assessment">Remove assessment</button>' : ''}<button class="button" type="button" id="cancel-section-entry">${readOnly ? 'Close' : 'Cancel'}</button>${readOnly ? '' : `<button class="primary" type="submit">${assessment ? 'Save assessment' : 'Save entry'}</button>`}</div>
    ${removable ? `<div id="assessment-removal" hidden>
      <p>Permanently remove <strong>${esc(entry.name)}</strong>?</p>
      <div class="modal-footer">
        <button class="button" type="button" id="cancel-assessment-removal">Keep assessment</button>
        <button class="danger" type="button" id="confirm-assessment-removal">Confirm removal</button>
      </div>
    </div>` : ''}
  </form>`;
  dialog.showModal();
  $('#cancel-section-entry').onclick = () => dialog.close();
  if (readOnly) return;
  if (removable) bindAssessmentRemoval(dialog, entry);
  $('#project-section-entry-form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled) return;
    const fields = Object.fromEntries(new FormData(form));
    const data = assessment ? {assessment: fields} : fields;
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
      toast(assessment ? 'Assessment saved' : 'Entry saved');
    } catch (error) {
      form.querySelector('.form-error').textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
}
