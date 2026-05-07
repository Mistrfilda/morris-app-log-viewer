import { basename, extname, isAbsolute, relative, resolve } from 'node:path'

export class UnsafePathError extends Error {
	constructor(message = 'Unsafe file path') {
		super(message)
		this.name = 'UnsafePathError'
	}
}

export function isPathInsideRoot(rootDirectory: string, targetPath: string) {
	const relativePath = relative(resolve(rootDirectory), resolve(targetPath))

	return relativePath === '' || (!relativePath.startsWith('..') && !isAbsolute(relativePath))
}

export function resolveInsideRoot(rootDirectory: string, requestedPath: string) {
	if (!requestedPath || requestedPath.includes('\0')) {
		throw new UnsafePathError('Missing or invalid file path')
	}

	const rootPath = resolve(rootDirectory)
	const targetPath = resolve(rootPath, requestedPath)

	if (!isPathInsideRoot(rootPath, targetPath)) {
		throw new UnsafePathError('File path escapes LOG_DIRECTORY')
	}

	return targetPath
}

export function resolveSafeFilePath(rootDirectory: string, fileName: string, allowedExtensions: string[]) {
	if (fileName !== basename(fileName)) {
		throw new UnsafePathError('Nested paths are not allowed')
	}

	const extension = extname(fileName).toLowerCase()

	if (!allowedExtensions.includes(extension)) {
		throw new UnsafePathError('File extension is not allowed')
	}

	return resolveInsideRoot(rootDirectory, fileName)
}