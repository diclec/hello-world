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
    ${rows || '<p class="empty">No entries yet.</p>'}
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
    <label>Notes<textarea name="description" rows="4" maxlength="10000">${esc(entry?.description)}</textarea></label>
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
