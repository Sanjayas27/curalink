const axios = require('axios');

const CLINICAL_TRIALS_BASE = 'https://clinicaltrials.gov/api/v2/studies';

async function searchClinicalTrials(query, disease, location = '', maxResults = 40) {
  try {
    const requests = [];

    // Recruiting trials
    requests.push(axios.get(CLINICAL_TRIALS_BASE, {
      params: {
        'query.cond': disease || query,
        'query.term': query,
        'filter.overallStatus': 'RECRUITING',
        pageSize: 20,
        format: 'json'
      },
      timeout: 15000
    }));

    // Completed trials
    requests.push(axios.get(CLINICAL_TRIALS_BASE, {
      params: {
        'query.cond': disease || query,
        'query.term': query,
        'filter.overallStatus': 'COMPLETED',
        pageSize: 20,
        format: 'json'
      },
      timeout: 15000
    }));

    const [recruitingRes, completedRes] = await Promise.allSettled(requests);

    const recruiting = recruitingRes.status === 'fulfilled'
      ? recruitingRes.value.data?.studies || []
      : [];
    const completed = completedRes.status === 'fulfilled'
      ? completedRes.value.data?.studies || []
      : [];

    const allTrials = [...recruiting, ...completed];

    return allTrials.slice(0, maxResults).map(study => {
      const proto = study?.protocolSection;
      const id = proto?.identificationModule;
      const status = proto?.statusModule;
      const eligibility = proto?.eligibilityModule;
      const contacts = proto?.contactsLocationsModule;
      const design = proto?.designModule;

      // Extract location info
      let locationInfo = '';
      const locations = contacts?.locations || [];
      if (locations.length > 0) {
        const loc = locations[0];
        locationInfo = [loc.city, loc.country].filter(Boolean).join(', ');
      }

      // Extract contact
      let contactInfo = '';
      const centralContacts = contacts?.centralContacts || [];
      if (centralContacts.length > 0) {
        const c = centralContacts[0];
        contactInfo = `${c.name || ''} ${c.phone ? '| ' + c.phone : ''} ${c.email ? '| ' + c.email : ''}`.trim();
      }

      // Eligibility criteria
      const eligibilityCriteria = eligibility?.eligibilityCriteria?.slice(0, 400) || 'Not specified';

      const nctId = id?.nctId || '';

      return {
        title: id?.briefTitle || id?.officialTitle || 'Untitled Trial',
        status: status?.overallStatus || 'Unknown',
        phase: design?.phases?.join(', ') || 'N/A',
        eligibilityCriteria,
        location: locationInfo || location || 'Multiple locations',
        contact: contactInfo || 'See trial listing',
        url: `https://clinicaltrials.gov/study/${nctId}`,
        nctId,
        startDate: status?.startDateStruct?.date || 'N/A',
        enrollment: design?.enrollmentInfo?.count || 'N/A'
      };
    }).filter(t => t.title && t.title !== 'Untitled Trial');

  } catch (err) {
    console.error('ClinicalTrials error:', err.message);
    return [];
  }
}

module.exports = { searchClinicalTrials };
