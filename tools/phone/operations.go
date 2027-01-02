package main

import (
	"regexp"
	"strconv"
	"strings"
)

// Keep dimensions exact when the request is already in the editor's syntax.
// Even these commands still require the browser's normal parser, validation,
// revision checks and explicit Apply. Never interpret code or remote URLs.
var advanced = map[string]string{
	"kerfmesh.viewer":   "Use millimetres. Syntax: gears A/B module M face F mm shaft D mm; coupling OD x BORE x THICKNESS mm N bolts D mm pcd P mm; flange OD x BORE x THICKNESS mm N holes D mm pcd P mm; plate W x L x T mm NxM holes D mm pitch X x Z mm; shaft D1xL1 / D2xL2 mm; extrude X Y / X Y / X Y mm depth D mm; revolve X Y / X Y / X Y mm.",
	"kerfmesh.duct":     "Use measured sections LENGTH m right/left/front/back/up/down. Start with extend only if explicitly requested. Other actions: T branch S1 at DISTANCE m right LENGTH m WIDTH mm; Y branch S2 at DISTANCE m left LENGTH m WIDTH x HEIGHT mm; reduce S2 to WIDTH mm; end at hood; blower on roof; roof height LEVEL m.",
	"kerfmesh.interior": "Use room W x D m; add dining set for N; add lounge set; add N chairs; budget AMOUNT.",
}
var layouts = regexp.MustCompile(`(?i)^(?:room [0-9.]+\s*x\s*[0-9.]+\s*m;\s*)?(?:add (?:a )?)?(?:dining set for [2468]|lounge set)(?:; .+)?$`)
var measured = regexp.MustCompile(`(?i)^(?:extend )?[0-9.]+\s*m (?:left|right|front|back|up|down)(?:; .+)+$`)
var network = regexp.MustCompile(`(?i)^(?:(?:add )?[ty] (?:branch )?s\d+ at |(?:resize|reduce|transition) s\d+ to )`)
var defined = regexp.MustCompile(`(?i)^(?:gears \d+[/x:]\d+ module |(?:coupling|plate|flange) [\d.]+\s*x\s*[\d.]+\s*x\s*[\d.]+\s*mm .*?(?:bolts|holes) |(?:shaft|extrude|revolve) [-\d. x/]+/)`)
var naturalGears = regexp.MustCompile(`(?i)^(?:please )?(?:(?:build|design|create|make) )?(?:a )?(?:spur )?gear(?: pair|s)(?: with)? (\d+)(?:t| teeth)?(?: and |/)(\d+)(?:t| teeth)?[,]? (?:with )?module ([\d.]+)(?: mm)?[,]? (?:a )?([\d.]+) mm (?:wide )?face(?: width)?[,]? (?:and )?([\d.]+) mm (?:shafts?|bores?)\.?$`)
var figure = regexp.MustCompile(`-?\d+(?:\.\d+)?`)
var complexTools = map[string][][2]string{
	"kerfmesh.viewer":   {{"gear", "gears "}, {"coupling", "coupling "}, {"plate", "plate "}, {"holes", "holes"}, {"bolts", "bolts"}, {"stepped shaft", "shaft "}, {"extrud", "extrude "}, {"revol", "revolve "}, {"repeat", "repeat "}},
	"kerfmesh.duct":     {{"branch", "branch "}, {"extend", "extend "}, {"blower", "blower"}, {"hood", "hood"}, {"reduc", "reduce "}, {"resize", "resize "}},
	"kerfmesh.interior": {{"dining", "dining set for "}, {"lounge set", "lounge set"}},
}

func direct(in request) string {
	s := strings.TrimSpace(in.Prompt)
	switch in.App {
	case "kerfmesh.viewer":
		if naturalGears.MatchString(s) {
			return naturalGears.ReplaceAllString(s, "gears $1/$2 module $3 face $4 mm shaft $5 mm")
		}
		if defined.MatchString(s) {
			return s
		}
	case "kerfmesh.duct":
		if network.MatchString(s) || measured.MatchString(s) {
			return s
		}
	case "kerfmesh.interior":
		if layouts.MatchString(s) {
			return s
		}
	}
	return ""
}
func retained(in request, cmd string) bool {
	input, out := strings.ToLower(in.Prompt), strings.ToLower(cmd)
	complex := in.App == "kerfmesh.duct" && len(figure.FindAllString(input, -1)) > 0
	for _, pair := range complexTools[in.App] {
		if strings.Contains(input, pair[0]) {
			if !strings.Contains(out, pair[1]) {
				return false
			}
			complex = true
		}
	}
	if !complex {
		return true
	}
	// Reject dropped/replaced measurements, even when another value is repeated.
	// This guard does not prove correct units or associations. The preview does
	// that work with the user, before the editor can apply a proposed change.
	numbers := map[float64]int{}
	for _, v := range figure.FindAllString(out, -1) {
		n, err := strconv.ParseFloat(v, 64)
		if err != nil {
			return false
		}
		numbers[n]++
	}
	for _, v := range figure.FindAllString(input, -1) {
		n, err := strconv.ParseFloat(v, 64)
		if err != nil || numbers[n] < 1 {
			return false
		}
		numbers[n]--
	}
	for _, n := range numbers {
		if n != 0 {
			return false
		}
	}
	return true
}
