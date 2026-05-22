# Monolog context display hints

Morris can render regular Monolog `context` generically. A PHP producer does not need to change its log format or add a processor for the UI to show common values such as `fileName`, `jsonError`, `response`, `request`, or `payload`.

If a producer wants more control, it can add optional Morris display hints to `extra.morris`. The original `context` should stay unchanged so logs remain compatible with Monolog, Tracy, and other tooling.

## Recommended structure

```json
{
	"morris": {
		"version": 1,
		"context": {
			"summary": ["fileName", "jsonError"],
			"fields": {
				"response": {
					"label": "Gemini response",
					"kind": "json",
					"language": "json",
					"collapsed": true
				}
			}
		}
	}
}
```

- `version`: currently `1`.
- `context.summary`: context keys that should be promoted into summary cards.
- `context.fields`: optional per-key display overrides.
- `label`: user-facing label for a context key.
- `kind`: one of `text`, `number`, `boolean`, `json`, `code`, `error`, `file`, or `unknown`.
- `language`: optional code-block language hint, for example `json`.
- `collapsed`: whether the field should be collapsed by default.

Hints are best-effort metadata. Morris ignores invalid or unknown hint values and falls back to generic rendering.

## Minimal PHP processor example

```php
<?php

final class MorrisContextDisplayProcessor
{
	/**
	 * @param array<string, mixed> $record
	 * @return array<string, mixed>
	 */
	public function __invoke(array $record): array
	{
		$context = $record['context'] ?? [];

		if (!is_array($context)) {
			return $record;
		}

		$summary = [];
		$fields = [];

		if (array_key_exists('fileName', $context)) {
			$summary[] = 'fileName';
			$fields['fileName'] = [
				'label' => 'File name',
				'kind' => 'file',
			];
		}

		if (array_key_exists('jsonError', $context)) {
			$summary[] = 'jsonError';
			$fields['jsonError'] = [
				'label' => 'JSON error',
				'kind' => 'error',
			];
		}

		if (array_key_exists('response', $context)) {
			$fields['response'] = [
				'label' => 'Gemini response',
				'kind' => 'json',
				'language' => 'json',
				'collapsed' => true,
			];
		}

		if ($summary === [] && $fields === []) {
			return $record;
		}

		$record['extra']['morris'] = [
			'version' => 1,
			'context' => [
				'summary' => $summary,
				'fields' => $fields,
			],
		];

		return $record;
	}
}
```

Register the processor in the producing application in the same way as other Monolog processors, for example with `$logger->pushProcessor(new MorrisContextDisplayProcessor());`.

The important part is that the processor only enriches `extra`. It must not replace or reformat the original `context` values:

```php
$this->logger->error('Gemini response is not a valid JSON object.', [
	'fileName' => $fileName,
	'jsonError' => $e->getMessage(),
]);
```

Morris will render this context even without `extra.morris`; the processor only provides display preferences.