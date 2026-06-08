const base = 'http://localhost:3001';
const creds = { username: 'dortusnimely', password: 'dortusnimely' };

(async () => {
  try {
    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(creds),
    });

    const loginData = await loginRes.json();
    if (!loginRes.ok) {
      console.error('Login failed', loginRes.status, loginData);
      process.exit(1);
    }

    const token = loginData.token;
    console.log('Login OK for', loginData.user.username);

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const casesRes = await fetch(`${base}/api/cases`, { headers });
    const casesData = await casesRes.json();
    const casesArray = Array.isArray(casesData) ? casesData : (casesData.data || []);
    if (!casesArray.length) {
      console.error('No cases found');
      process.exit(1);
    }

    const caseId = casesArray[0].id;
    console.log('Using caseId', caseId);

    const notesBeforeRes = await fetch(`${base}/api/case-notes/${caseId}`, { headers });
    const notesBefore = await notesBeforeRes.json();
    const beforeCount = Array.isArray(notesBefore.notes) ? notesBefore.notes.length : (notesBefore.length || 0);
    console.log('Notes before count:', beforeCount);

    const notePostRes = await fetch(`${base}/api/case-notes`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        case_id: caseId,
        content: 'Validation note from script',
        note_type: 'update',
        severity: 'normal',
      }),
    });
    const notePostData = await notePostRes.text();
    console.log('Note post status:', notePostRes.status, notePostData);

    const notesAfterRes = await fetch(`${base}/api/case-notes/${caseId}`, { headers });
    const notesAfter = await notesAfterRes.json();
    const afterCount = Array.isArray(notesAfter.notes) ? notesAfter.notes.length : (notesAfter.length || 0);
    console.log('Notes after count:', afterCount);

    const closurePostRes = await fetch(`${base}/api/case-closure`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        case_id: caseId,
        closing_reason: 'solved',
        closure_date: new Date().toISOString().slice(0, 10),
        disposition: 'guilty',
        notes: 'Validation closure test',
        assigned_to: 'validation-script',
      }),
    });
    const closurePostData = await closurePostRes.text();
    console.log('Closure post status:', closurePostRes.status, closurePostData);

    const closureListRes = await fetch(`${base}/api/case-closure/list`, { headers });
    const closureListText = await closureListRes.text();
    console.log('Closure list status:', closureListRes.status);
    console.log('Closure list preview:', closureListText.slice(0, 400));
  } catch (err) {
    console.error('Validation ERROR', err);
    process.exit(1);
  }
})();
