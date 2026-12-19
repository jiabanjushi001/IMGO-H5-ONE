package server

import "strings"

// country reads the original country field because the display formatter
// omits "中国" from domestic province/city labels.
func (d *ipDatabase) country(ip string) string {
	addr, ok := parseRequestIP(ip)
	if d == nil || !ok || !addr.Is4() || !addr.IsGlobalUnicast() || addr.IsPrivate() {
		return ""
	}
	if parts := strings.Split(d.qqzeng.find(addr.String()), "|"); len(parts) >= 4 {
		if country := strings.TrimSpace(parts[1]); country != "" && country != "保留" {
			return country
		}
	}
	if parts := strings.Fields(d.findLegacy(addr.String())); len(parts) > 0 {
		return parts[0]
	}
	return ""
}

func (a *App) requireRegistrationRegion(mode, ip string) error {
	switch mode {
	case "", "all":
		return nil
	case "cn":
		if a.ipdb == nil {
			return clientError{"注册地区验证暂不可用，请稍后重试", 503}
		}
		if a.ipdb.country(ip) == "中国" {
			return nil
		}
		return clientError{"仅允许中国 IP 注册", 403}
	default:
		return clientError{"注册地区验证暂不可用，请稍后重试", 503}
	}
}
