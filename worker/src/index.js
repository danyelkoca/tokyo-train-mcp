const ODPT_BASE = 'https://api.odpt.org/api/v4/';

const CORS_HEADERS = {
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Methods': 'GET, OPTIONS',
	'Access-Control-Allow-Headers': 'Content-Type',
};

// Route config: path -> { resource, paramMap, ttl (seconds) }
const ROUTES = {
	'/timetables': {
		resource: 'odpt:StationTimetable',
		paramMap: { station: 'odpt:station', railway: 'odpt:railway', direction: 'odpt:railDirection' },
		ttl: 86400, // 24h
	},
	'/trains': {
		resource: 'odpt:Train',
		paramMap: { railway: 'odpt:railway' },
		ttl: 30,
	},
	'/alerts': {
		resource: 'odpt:TrainInformation',
		paramMap: { railway: 'odpt:railway', operator: 'odpt:operator' },
		ttl: 60,
	},
	'/fares': {
		resource: 'odpt:RailwayFare',
		paramMap: { from: 'odpt:fromStation', to: 'odpt:toStation' },
		ttl: 604800, // 7 days
	},
	'/stations': {
		resource: 'odpt:Station',
		paramMap: { id: 'owl:sameAs' },
		ttl: 604800, // 7 days
	},
	'/passenger-survey': {
		resource: 'odpt:PassengerSurvey',
		paramMap: { id: 'owl:sameAs' },
		ttl: 2592000, // 30 days
	},
	'/railways': {
		resource: 'odpt:Railway',
		paramMap: { id: 'owl:sameAs' },
		ttl: 604800, // 7 days
	},
};

function jsonResponse(data, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
	});
}

async function fetchODPT(resource, params, apiKey) {
	const url = new URL(`${ODPT_BASE}${resource}`);
	url.searchParams.set('acl:consumerKey', apiKey);
	for (const [key, value] of Object.entries(params)) {
		url.searchParams.set(key, value);
	}

	const response = await fetch(url.toString());
	if (!response.ok) {
		const text = await response.text().catch(() => '');
		throw new Error(`ODPT ${response.status}: ${text}`);
	}
	return response.json();
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);

		// CORS preflight
		if (request.method === 'OPTIONS') {
			return new Response(null, { status: 204, headers: CORS_HEADERS });
		}

		if (request.method !== 'GET') {
			return jsonResponse({ error: 'Method not allowed' }, 405);
		}

		// Health check
		if (url.pathname === '/' || url.pathname === '/health') {
			return jsonResponse({ status: 'ok', routes: Object.keys(ROUTES) });
		}

		// Route matching
		const route = ROUTES[url.pathname];
		if (!route) {
			return jsonResponse({ error: 'Not found', routes: Object.keys(ROUTES) }, 404);
		}

		// Build ODPT params from query string
		const odptParams = {};
		for (const [queryKey, odptKey] of Object.entries(route.paramMap)) {
			const value = url.searchParams.get(queryKey);
			if (value) odptParams[odptKey] = value;
		}

		// KV cache key
		const cacheKey = `${url.pathname}?${new URLSearchParams(odptParams).toString()}`;

		// Check KV cache
		if (env.KV) {
			try {
				const cached = await env.KV.get(cacheKey, 'json');
				if (cached) {
					return jsonResponse(cached);
				}
			} catch {}
		}

		// Fetch from ODPT
		try {
			const data = await fetchODPT(route.resource, odptParams, env.ODPT_API_KEY);

			// Store in KV
			if (env.KV) {
				try {
					await env.KV.put(cacheKey, JSON.stringify(data), { expirationTtl: route.ttl });
				} catch {}
			}

			return jsonResponse(data);
		} catch (err) {
			console.error(`Error fetching ${route.resource}:`, err.message);
			return jsonResponse({ error: err.message }, 502);
		}
	},
};
