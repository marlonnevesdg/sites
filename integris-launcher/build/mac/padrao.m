/* integris-padrao (12/12/2026): faz de um app do Integris (PhotoEdit.app, VideoEdit.app...) o padrão do Mac para abrir as extensões dele.
   Compilado no build do Mac (build/mac/compilar.sh) e levado no Resources do Integris Launcher.
   Existe porque o script do osascript (JXA) não consegue passar o bloco de resposta para o NSWorkspace.
   Uso: integris-padrao <bundle id> <caminho do .app> <extensão>...
   Uma linha por extensão: extensão \t tipo (UTI) \t app que abre agora \t motivo (quando o macOS não aceitou). */
#import <AppKit/AppKit.h>
#import <CoreServices/CoreServices.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#include <stdatomic.h>

static NSString *tipoDaExtensao(NSString *ext) {
  if (@available(macOS 11.0, *)) {
    UTType *t = [UTType typeWithFilenameExtension:ext];
    return t ? t.identifier : @"";
  }
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  CFStringRef u = UTTypeCreatePreferredIdentifierForTag(kUTTagClassFilenameExtension, (__bridge CFStringRef)ext, NULL);
#pragma clang diagnostic pop
  return u ? (__bridge_transfer NSString *)u : @"";
}

static NSString *quemAbre(NSString *uti, NSString *bundleId, NSString *app) {
  if (@available(macOS 12.0, *)) {
    UTType *t = [UTType typeWithIdentifier:uti];
    NSURL *u = t ? [[NSWorkspace sharedWorkspace] URLForApplicationToOpenContentType:t] : nil;
    if (u) return u.path;
  }
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  CFStringRef b = LSCopyDefaultRoleHandlerForContentType((__bridge CFStringRef)uti, kLSRolesAll);
#pragma clang diagnostic pop
  NSString *s = b ? (__bridge_transfer NSString *)b : @"";
  return [s caseInsensitiveCompare:bundleId] == NSOrderedSame ? app : s;
}

static NSString *limpo(NSString *s) {
  return [[s stringByReplacingOccurrencesOfString:@"\t" withString:@" "] stringByReplacingOccurrencesOfString:@"\n" withString:@" "];
}

int main(int argc, const char *argv[]) {
  @autoreleasepool {
    if (argc < 4) { fprintf(stderr, "uso: integris-padrao <bundle id> <caminho do .app> <extensão>...\n"); return 2; }
    NSString *bundleId = @(argv[1]), *app = @(argv[2]);
    NSURL *appUrl = [NSURL fileURLWithPath:app];
    for (int i = 3; i < argc; i++) {
      NSString *ext = @(argv[i]);
      NSString *uti = tipoDaExtensao(ext);
      if (!uti.length || [uti hasPrefix:@"dyn."]) { printf("%s\t\t\tsem tipo\n", ext.UTF8String); continue; }
      __block NSString *motivo = @"";
      __block atomic_bool feito = false;
      if (@available(macOS 12.0, *)) {
        UTType *t = [UTType typeWithIdentifier:uti];
        if (t) {
          [[NSWorkspace sharedWorkspace] setDefaultApplicationAtURL:appUrl toOpenContentType:t completionHandler:^(NSError *e) {
            if (e) motivo = [NSString stringWithFormat:@"%@ %ld", e.domain, (long)e.code];
            atomic_store(&feito, true);
          }];
          NSDate *fim = [NSDate dateWithTimeIntervalSinceNow:10];
          while (!atomic_load(&feito) && fim.timeIntervalSinceNow > 0) [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.1]];
          if (!atomic_load(&feito)) motivo = @"o macOS não respondeu";
        }
      }
      if (!atomic_load(&feito) || motivo.length) {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
        OSStatus st = LSSetDefaultRoleHandlerForContentType((__bridge CFStringRef)uti, kLSRolesAll, (__bridge CFStringRef)bundleId);
#pragma clang diagnostic pop
        if (st != noErr || motivo.length) motivo = [NSString stringWithFormat:@"%@%@LaunchServices %d", motivo, motivo.length ? @" / " : @"", (int)st];
      }
      NSString *agora = @"";
      for (int k = 0; k < 30; k++) {   // o macOS leva um instante para mostrar a troca
        agora = quemAbre(uti, bundleId, app);
        if ([agora isEqualToString:app]) break;
        [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.1]];
      }
      printf("%s\t%s\t%s\t%s\n", ext.UTF8String, uti.UTF8String, limpo(agora).UTF8String, limpo(motivo).UTF8String);
    }
  }
  return 0;
}
