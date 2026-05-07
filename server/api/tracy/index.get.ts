import { listFiles } from '../../services/fileService'

export default defineEventHandler(async () => ({
	files: await listFiles('tracyHtml'),
}))