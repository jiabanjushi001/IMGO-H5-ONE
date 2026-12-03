package main

import (
	"context"
	"flag"
	"imgo/internal/server"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"
)

const (
	httpReadHeaderTimeout = 10 * time.Second
	httpRequestTimeout    = 30 * time.Minute
	httpIdleTimeout       = 90 * time.Second
)

func newHTTPServer(addr string, handler http.Handler) *http.Server {
	return &http.Server{
		Addr:              addr,
		Handler:           handler,
		ReadHeaderTimeout: httpReadHeaderTimeout,
		// A permitted 200 MB video can take well over 90 seconds on a normal
		// uplink. The request body remains capped by Router's MaxBytesReader.
		ReadTimeout:    httpRequestTimeout,
		WriteTimeout:   httpRequestTimeout,
		IdleTimeout:    httpIdleTimeout,
		MaxHeaderBytes: 1 << 20,
	}
}

func main() {
	migrate := flag.Bool("migrate", false, "apply additive migration to existing database")
	initialize := flag.Bool("init", false, "initialize an empty database and create the initial super administrator")
	admin := flag.Bool("create-admin", false, "create admin using ADMIN_ACCOUNT and ADMIN_PASSWORD environment variables")
	imageMigration := flag.Bool("migrate-images-to-oss", false, "copy registered local images to Alibaba Cloud OSS")
	imageDryRun := flag.Bool("image-migration-dry-run", false, "preview the image migration without uploading or updating the database")
	flag.Parse()
	if (*imageDryRun && !*imageMigration) || (*imageMigration && (*migrate || *initialize || *admin)) {
		slog.Error("请单独运行 -migrate-images-to-oss，可搭配 -image-migration-dry-run")
		os.Exit(2)
	}
	cfg, e := server.EnvConfig()
	if e != nil {
		slog.Error("configuration", "error", e)
		os.Exit(1)
	}
	app, e := server.New(cfg)
	if e != nil {
		slog.Error("startup", "error", e)
		os.Exit(1)
	}
	defer app.Close()
	if *imageMigration {
		ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
		defer stop()
		result, err := app.MigrateLocalImagesToOSS(ctx, *imageDryRun)
		slog.Info("历史图片迁移统计", "dry_run", *imageDryRun, "ready", result.Ready, "migrated", result.Migrated, "skipped", result.Skipped, "failed", result.Failed, "bytes", result.Bytes)
		if err != nil || result.Failed != 0 {
			slog.Error("历史图片迁移未全部完成", "error", err, "failed", result.Failed)
			os.Exit(1)
		}
		return
	}
	if *migrate || *initialize || *admin {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
		defer cancel()
		switch {
		case *initialize:
			e = app.Initialize(ctx, os.Getenv("ADMIN_ACCOUNT"), os.Getenv("ADMIN_PASSWORD"))
		case *migrate:
			e = app.Migrate(ctx, false)
			if e == nil && *admin {
				e = app.CreateAdmin(ctx, os.Getenv("ADMIN_ACCOUNT"), os.Getenv("ADMIN_PASSWORD"))
			}
		case *admin:
			e = app.CreateAdmin(ctx, os.Getenv("ADMIN_ACCOUNT"), os.Getenv("ADMIN_PASSWORD"))
		}
		if e != nil {
			slog.Error("database operation", "error", e)
			os.Exit(1)
		}
		if *initialize {
			slog.Info("数据库初始化完成，已创建超级管理员")
		} else {
			slog.Info("database operation completed")
		}
		return
	}
	upgradeCtx, upgradeCancel := context.WithTimeout(context.Background(), 10*time.Minute)
	e = app.EnsureAddonSchema(upgradeCtx)
	upgradeCancel()
	if e != nil {
		slog.Error("automatic database upgrade failed", "error", e)
		os.Exit(1)
	}
	if e = app.CheckSchema(context.Background()); e != nil {
		slog.Error("schema", "error", e)
		os.Exit(1)
	}
	app.StartBatchUserTasks()
	app.StartOverviewMetrics()
	httpServer := newHTTPServer(cfg.Addr, app.Router())
	tcpAddr := strings.TrimSpace(os.Getenv("IMGO_TCP_ADDR"))
	tcpCertFile := strings.TrimSpace(os.Getenv("IMGO_TCP_TLS_CERT"))
	tcpKeyFile := strings.TrimSpace(os.Getenv("IMGO_TCP_TLS_KEY"))
	var tcpListener net.Listener
	if tcpAddr != "" {
		tcpListener, e = server.ListenTCP(tcpAddr, tcpCertFile, tcpKeyFile)
		if e != nil {
			slog.Error("TCP startup", "error", e)
			os.Exit(1)
		}
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		slog.Info("Imgo listening", "address", cfg.Addr)
		if e := httpServer.ListenAndServe(); e != nil && e != http.ErrServerClosed {
			slog.Error("serve", "error", e)
			stop()
		}
	}()
	tcpDone := make(chan struct{})
	if tcpListener != nil {
		go func() {
			defer close(tcpDone)
			slog.Info("Imgo TCP listening", "address", tcpAddr, "tls", tcpCertFile != "")
			if e := app.ServeTCP(ctx, tcpListener); e != nil {
				slog.Error("TCP serve", "error", e)
				stop()
			}
		}()
	} else {
		close(tcpDone)
	}
	<-ctx.Done()
	shutdown, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if e = httpServer.Shutdown(shutdown); e != nil {
		slog.Error("shutdown", "error", e)
	}
	select {
	case <-tcpDone:
	case <-shutdown.Done():
		slog.Error("TCP shutdown", "error", shutdown.Err())
	}
}
