package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

// Grammar is trusted code. Neither site visitors nor model responses supply URLs,
// tools, paths, sampler options or the model name.
var prompts = map[string]string{
	"kerfmesh.viewer":   "Create a concept mesh. Use millimetres only. Allowed commands: box WIDTH x HEIGHT x DEPTH mm, cylinder DIAMETER x LENGTH mm, tube OUTER_DIAMETER x INNER_DIAMETER x LENGTH mm, sphere DIAMETER mm, flange OUTER_DIAMETER x BORE_DIAMETER x THICKNESS mm. Cylinder and tube axis Y. Optional center suffix: at X Y Z mm. For assemblies combine up to eight shapes. Example: box 100 x 10 x 100 mm; cylinder 20 x 50 mm at 0 30 0 mm. If size is unspecified choose reasonable concept sizes. No simulation or engineering certification.",
	"kerfmesh.duct":     "Preserve measurements. Commands: diameter 315 mm; length 8 m; rectangular duct 400 x 250 mm; hood 2700 x 1200 x 450 mm; airflow 900 m³/h. For a route, give each measured leg then direction (right, left, front, back, up, down). Example: 3 m right; 2 m front; blower on roof. Do not invent measurements.",
	"kerfmesh.interior": "Preserve measurements. Examples: room 6 x 5 m; ceiling height 3 m; budget 180000; rotate sofa 180 degrees; sofa finish Linen; add chair; add table; add sofa; add bench; add cabinet; add planter. Add one item per command. Do not invent measurements.",
	"kerfmesh.motion":   "Use one setting per command. Examples: gravity off; gravity -y; damping 0.1; drive 2 N·m; force y -5 N; density 2700 kg/m³. Do not invent measurements or run studies.",
}

// Load once while the phone is still offline. Avoid charging the first
// user for a cold start. The launcher terminates Ollama on shutdown.
func (p *phone) warm(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, 4*time.Minute)
	defer cancel()
	fmt.Println("Loading the model before accepting jobs…")
	var res struct{ Done bool }
	body := map[string]any{"model": model, "stream": false, "keep_alive": -1, "options": map[string]int{"num_ctx": 2048, "num_thread": 3}}
	if err := p.exchange(ctx, p.local+"generate", body, &res); err != nil || !res.Done {
		return errors.New("could not load Qwen. Check available memory and restart")
	}
	return nil
}

var measuredLeg = regexp.MustCompile(`(?i)^length ([0-9]+(?:[.][0-9]+)? *(?:m|cm|mm|ft) (?:left|right|front|back|up|down))$`)
var repeatedMM = regexp.MustCompile(`(?i)([0-9]) *mm *[x×] *`)

func canonical(app, text string) string {
	if app == "kerfmesh.viewer" {
		return repeatedMM.ReplaceAllString(text, "${1} x ")
	}
	if app != "kerfmesh.duct" {
		return text
	}
	parts := strings.Split(text, ";")
	for i, s := range parts {
		parts[i] = measuredLeg.ReplaceAllString(strings.TrimSpace(s), "$1")
	}
	return strings.Join(parts, "; ")
}
func (p *phone) translate(ctx context.Context, in request) (string, error) {
	instruction, ok := prompts[in.App]
	if !ok {
		return "", invalid
	}
	if exact := direct(in); exact != "" {
		if utf8.RuneCountInString(exact) > 200 || strings.ContainsAny(exact, "{}<>\x00") {
			return "", invalid
		}
		return exact, nil
	}
	ctx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()
	format := map[string]any{"type": "object", "additionalProperties": false, "required": []string{"command"}, "properties": map[string]any{"command": map[string]any{"type": "string", "maxLength": 200}}}
	system := "Translate a design request into JSON with one command string, up to 200 characters total. Separate multiple commands with semicolons. Use ONLY supported syntax. Return an empty command for unrelated or unsupported work. No explanations, tools or code. " + instruction
	plan := formFor(in)
	if plan != nil {
		system = "Extract measurements into JSON for a KerfMesh design. Output string values without units. Fill " + strings.Join(plan.fields, ", ") + ". Copy each number exactly once from the user's description in the correct slot. Keep original order unless labelled otherwise."
		format = plan.schema()
	} else {
		for _, pair := range complexTools[in.App] {
			if strings.Contains(strings.ToLower(in.Prompt), pair[0]) {
				system = "Translate the requested features to JSON with one command string. Preserve every value. Never invent dimensions. Separate operations by semicolons. " + advanced[in.App]
				break
			}
		}
	}
	body := map[string]any{
		"model": model, "stream": false, "format": format, "keep_alive": -1,
		"options": map[string]any{"temperature": 0, "num_ctx": 2048, "num_predict": 160, "num_thread": 3},
		"messages": []map[string]string{
			{"role": "system", "content": system},
			{"role": "user", "content": in.Prompt},
		},
	}
	var output struct {
		Done       bool
		DoneReason string `json:"done_reason"`
		Message    struct{ Content string }
	}
	err := p.exchange(ctx, p.local+"chat", body, &output)
	var result struct{ Command string }
	if err != nil || !output.Done || output.DoneReason == "length" {
		return "", invalid
	}
	if plan != nil {
		result.Command, err = plan.render(output.Message.Content)
		if err != nil {
			return "", invalid
		}
	} else if json.Unmarshal([]byte(output.Message.Content), &result) != nil {
		return "", invalid
	}
	s := strings.TrimSpace(result.Command)
	if s == "" || s == "NONE" || utf8.RuneCountInString(s) > 200 || strings.ContainsAny(s, "{}<>\x00") {
		return "", invalid
	}
	s = canonical(in.App, s)
	if !retained(in, s) || utf8.RuneCountInString(s) > 200 {
		return "", invalid
	}
	return s, nil
}
