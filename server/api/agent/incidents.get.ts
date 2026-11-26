import { createError, getQuery } from 'h3'

import { getLogViewerConfig } from '../../config'
import {
	formatIncidentsMarkdown,
	readOptionalQueryString,
	readStrictIntQuery,
	resolveAgentResponseFormat,
	sendAgentResponse,
} from '../../services/agentFormatter'
import { type AgentIncidentSourceFilter, getAgentIncidents } from '../../services/agentIncidentService'

const ALLOWED_SOURCES = new Set<AgentIncidentSourceFilter>(['all', 'log', 'tracy'])

export default defineEventHandler(async (event) => {
	const query = getQuery(event) as Record<string, unknown>
	const format = resolveAgentResponseFormat(event, query)
	const days = readStrictIntQuery(query.days, 'days', { defaultValue: 7, min: 1, max: 90 })
	const maxFiles = readStrictIntQuery(query.maxFiles, 'maxFiles', { defaultValue: 20, min: 1, max: 100 })
	const limit = readStrictIntQuery(query.limit, 'limit', { defaultValue: 20, min: 1, max: 100 })
	const level = readOptionalQueryString(query.level, 'level')
	const q = readOptionalQueryString(query.q, 'q')
	const rawSource = readOptionalQueryString(query.source, 'source') ?? 'all'

	if (!ALLOWED_SOURCES.has(rawSource as AgentIncidentSourceFilter)) {
		throw createError({
			statusCode: 400,
			statusMessage: 'Invalid source parameter. Expected all, log, or tracy.',
		})
	}

	const config = getLogViewerConfig()
	const response = await getAgentIncidents(
		{
			days,
			maxFiles,
			limit,
			level,
			source: rawSource as AgentIncidentSourceFilter,
			q,
		},
		config,
	)

	return sendAgentResponse(event, format, response, formatIncidentsMarkdown)
})
