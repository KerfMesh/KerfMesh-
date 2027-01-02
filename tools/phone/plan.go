package main

import (
	"encoding/json"
	"regexp"
	"strings"
)

// Keep the shape of a compound operation under program control. For familiar
// requests Ollama fills named slots with measurements copied from the request.
// The final command must also pass retained() and the browser's tool schema.
type form struct {
	pattern string
	fields  []string
	choices map[string][]string
}

var labelled = map[string]*regexp.Regexp{
	"main_length_m":    regexp.MustCompile(`\b(\d+(?:\.\d+)?)\s*m\s+(?:to the )?(?:right|left|front|back)\b`),
	"distance_along_m": regexp.MustCompile(`\bat\s+(\d+(?:\.\d+)?)\s*m\b`),
	"parent_span":      regexp.MustCompile(`\bs(\d+)\b`),
	"branch_length_m":  regexp.MustCompile(`\b(\d+(?:\.\d+)?)\s*m\s+long\b`),
	"outlet_mm":        regexp.MustCompile(`\b(\d+(?:\.\d+)?)\s*mm\b`),
}
var sideWords = regexp.MustCompile(`\b(?:left|right|front|back)\b`)
var tee = regexp.MustCompile(`\b([ty])[- ]branch\b`)
var foreignUnits = regexp.MustCompile(`\b(?:cm|inch|inches|feet|ft|yards?|yd)\b`)

func formFor(in request) *form {
	s := strings.ToLower(in.Prompt)
	nums := figure.FindAllString(s, -1)
	if foreignUnits.MatchString(s) {
		return nil
	}
	var fields, pattern string
	choices := map[string][]string{}
	switch in.App {
	case "kerfmesh.viewer":
		switch {
		case strings.Contains(s, "gear") && len(nums) == 5 && strings.Contains(s, "module") && strings.Contains(s, "mm"):
			fields = "pinion_teeth driven_teeth module_mm face_width_mm shaft_diameter_mm"
			pattern = "gears {pinion_teeth}/{driven_teeth} module {module_mm} face {face_width_mm} mm shaft {shaft_diameter_mm} mm"
		case strings.Contains(s, "coupling") && len(nums) == 6 && strings.Contains(s, "bolt") && strings.Contains(s, "mm"):
			fields = "outer_mm bore_mm thickness_mm bolt_count bolt_diameter_mm pitch_circle_mm"
			pattern = "coupling {outer_mm} x {bore_mm} x {thickness_mm} mm {bolt_count} bolts {bolt_diameter_mm} mm pcd {pitch_circle_mm} mm"
		case strings.Contains(s, "plate") && strings.Contains(s, "holes") && len(nums) == 8 && strings.Contains(s, "mm"):
			fields = "width_mm length_mm thickness_mm columns rows hole_diameter_mm x_pitch_mm z_pitch_mm"
			pattern = "plate {width_mm} x {length_mm} x {thickness_mm} mm {columns} x {rows} holes {hole_diameter_mm} mm pitch {x_pitch_mm} x {z_pitch_mm} mm"
		}
	case "kerfmesh.interior":
		if strings.Contains(s, "dining") && strings.Contains(s, "room") && !strings.Contains(s, "mm") && (len(nums) == 3 || len(nums) == 4 && strings.Contains(s, "budget")) {
			fields = "width_m depth_m chair_count"
			pattern = "room {width_m} x {depth_m} m; add dining set for {chair_count}"
			if len(nums) == 4 {
				fields += " budget"
				pattern += "; budget {budget}"
			}
		}
	case "kerfmesh.duct":
		dir := sideWords.FindAllString(s, -1)
		kind := tee.FindStringSubmatch(s)
		if len(nums) == 5 && len(kind) == 2 && len(dir) == 2 && strings.Contains(s, "mm") && (dir[1] == "left" || dir[1] == "right") {
			fields = "main_length_m parent_span distance_along_m branch_length_m outlet_mm"
			pattern = "{main_length_m} m " + dir[0] + "; " + strings.ToUpper(kind[1]) + " branch S{parent_span} at {distance_along_m} m " + dir[1] + " {branch_length_m} m {outlet_mm} mm"
			if strings.Contains(s, "extend") {
				pattern = "extend " + pattern
			}
		}
	}
	if pattern == "" {
		return nil
	}
	keys := strings.Fields(fields)
	for _, k := range keys {
		choices[k] = nums
		if label := labelled[k]; label != nil {
			if matches := label.FindAllStringSubmatch(s, -1); len(matches) == 1 {
				choices[k] = []string{matches[0][1]}
			}
		}
	}
	return &form{pattern, keys, choices}
}
func (f *form) schema() map[string]any {
	properties := map[string]any{}
	for _, key := range f.fields {
		properties[key] = map[string]any{"type": "string", "enum": f.choices[key], "description": "Copy the " + key + " from the request, without units."}
	}
	return map[string]any{"type": "object", "properties": properties, "required": f.fields, "additionalProperties": false}
}

func (f *form) render(raw string) (string, error) {
	values := map[string]string{}
	if json.Unmarshal([]byte(raw), &values) != nil || len(values) != len(f.fields) {
		return "", invalid
	}
	s := f.pattern
	for _, name := range f.fields {
		found := false
		for _, n := range f.choices[name] {
			if values[name] == n {
				found = true
				break
			}
		}
		if !found {
			return "", invalid
		}
		s = strings.ReplaceAll(s, "{"+name+"}", values[name])
	}
	return s, nil
}
