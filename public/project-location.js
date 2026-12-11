globalThis.PmoLocation = {
  suiteFields: [
    ['floor', 'Floor', 'text'],
    ['suite', 'Suite', 'text'],
    ['specialty', 'Specialty', 'text'],
    ['providers', 'Number of Providers', 'number'],
    ['siteContact', 'Site Contact', 'text'],
    ['mainPhone', 'Main Phone Number', 'tel'],
    ['fax', 'Fax Number', 'tel']
  ],
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
};

function projectLocationPanel(project) {
  const location = project.location;
  const editable = ['admin', 'manager'].includes(identity.role) && project.status !== 'Closed';
  const suites = (location?.suites || []).map(suite => `<details class="location-suite">
    <summary>${esc(suite.suite)}${suite.floor ? ' · ' + esc(suite.floor) : ''}</summary>
    <div class="table-scroll location-suite-scroll" tabindex="0" role="region" aria-label="Suite ${esc(suite.suite)} details">
      <table class="location-suite-table"><colgroup span="${PmoLocation.suiteFields.length - 2}"></colgroup><colgroup span="${PmoLocation.days.length}"></colgroup>
        <thead>
          <tr>
            ${PmoLocation.suiteFields.slice(2).map(([, label]) => `<th scope="col" rowspan="2">${label}</th>`).join('')}
            <th scope="colgroup" colspan="${PmoLocation.days.length}">Hours of Operation</th>
          </tr>
          <tr>${PmoLocation.days.map(day => `<th scope="col">${day}</th>`).join('')}</tr>
        </thead>
        <tbody><tr>
          ${PmoLocation.suiteFields.slice(2).map(([key]) => `<td>${esc(suite[key] ?? '—') || '—'}</td>`).join('')}
          ${PmoLocation.days.map(day => `<td>${esc(suite.hours?.[day] || '—')}</td>`).join('')}
        </tr></tbody>
      </table>
    </div>
  </details>`).join('');
  return `<section class="panel padded project-location-panel" aria-labelledby="project-location-title">
    <div class="section-heading"><h2 id="project-location-title">Location Details</h2>
    ${editable ? '<button class="button" id="edit-project-location">Edit location details</button>' : ''}</div>
    ${location ? `<p><strong>Location Address</strong> · ${esc(location.address)}</p>${suites || '<p class="muted">No suites added.</p>'}` : '<p class="muted">No location details recorded.</p>'}
  </section>`;
}

function bindProjectLocation(project) {
  const button = $('#edit-project-location');
  if (button) button.onclick = () => projectLocationForm(project);
}

function projectLocationForm(project) {
  const dialog = $('#modal');
  const heading = project ? 'Edit location details' : 'New project';
  dialog.innerHTML = `<form id="project-location-form">
    <div class="modal-heading"><h2>${heading}</h2><button class="icon-button" type="button" id="close-location" aria-label="Close dialog">✕</button></div>
    <fieldset class="location-fields"><legend>Location Details</legend>
      ${field('Location Address', 'address', project?.location?.address, 'text', true)}
      <div id="location-suites"></div>
      <button class="button" type="button" id="add-location-suite">＋ Add suite</button>
    </fieldset>
    <p class="form-error" role="alert"></p>
    <div class="modal-footer"><button class="button" type="button" id="cancel-location">Cancel</button><button class="primary" type="submit">${project ? 'Save changes' : 'Create project'}</button></div>
  </form>`;
  const form = $('#project-location-form');
  const suites = $('#location-suites');
  function addSuite(values = {}) {
    const suite = document.createElement('fieldset');
    suite.className = 'location-suite';
    suite.innerHTML = `<legend>Suite details</legend>
      <div class="form-grid">${PmoLocation.suiteFields.map(([key, label, type]) => type === 'number'
        ? `<label>${label}<input name="${key}" type="number" min="0" step="1" value="${esc(values[key])}"></label>`
        : field(label, key, values[key], type, key === 'suite')).join('')}</div>
      <h3>Hours of Operation</h3>
      <div class="form-grid">${PmoLocation.days.map(day => field(day, day, values.hours?.[day])).join('')}</div>
      <button class="text-button" type="button" data-remove-location-suite>Remove suite</button>`;
    suite.querySelector('[data-remove-location-suite]').onclick = () => suite.remove();
    suites.append(suite);
    return suite;
  }
  for (const suite of project?.location?.suites || []) addSuite(suite);
  $('#add-location-suite').onclick = () => addSuite().querySelector('[name="floor"]').focus();
  $('#close-location').onclick = $('#cancel-location').onclick = () => dialog.close();
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    const location = {
      address: form.elements.address.value,
      suites: [...suites.children].map(suite => ({
        ...Object.fromEntries(PmoLocation.suiteFields.map(([key]) => [key, suite.querySelector(`[name="${key}"]`).value])),
        hours: Object.fromEntries(PmoLocation.days.map(day => [day, suite.querySelector(`[name="${day}"]`).value]))
      }))
    };
    const data = project ? {location, revision: project.revision} : {
      location,
      portfolioId: scopePortfolio === 'unassigned' || page === 'Portfolio Home' ? '' : scopePortfolio,
      programId: page === 'Portfolio Home' ? '' : scopeProgram
    };
    submit.disabled = true;
    try {
      await api('projects' + (project ? '/' + encodeURIComponent(project.id) : ''), project ? 'PATCH' : 'POST', data);
      dialog.close();
      await load();
      toast(project ? 'Location details saved' : 'Project created');
    } catch (error) {
      form.querySelector('.form-error').textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
  dialog.showModal();
}
