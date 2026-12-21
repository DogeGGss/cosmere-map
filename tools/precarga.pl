#!/usr/bin/env perl
# Rehace en index.html la lista de módulos que se piden al entrar, siguiendo los
# `import` desde main.js y cosmos.js. Se corre desde la raíz del proyecto cuando
# se agrega o se saca un archivo de js/:   perl tools/precarga.pl
# Si la lista queda vieja no se rompe nada: ese archivo sólo llega un poco más tarde.
use strict;
use warnings;

sub slurp { open my $f, '<:raw', $_[0] or die "No se pudo leer $_[0]\n"; local $/; my $t = <$f>; $t =~ s/\r\n/\n/g; return $t }

my (%seen, @order);
my @queue = ('js/main.js', 'js/views/cosmos.js');
while (@queue) {
  my $file = shift @queue;
  next if $seen{$file}++;
  push @order, $file;
  my $text = slurp($file);
  (my $dir = $file) =~ s/[^\/]+$//;
  while ($text =~ /^\s*(?:import|export)\b[^;'"]*?from\s*['"](\.[^'"]+)['"]|^import\s*['"](\.[^'"]+)['"]/mg) {
    my $path = $dir . ($1 // $2);
    $path =~ s{/\./}{/}g;
    1 while $path =~ s{[^/]+/\.\./}{};
    push @queue, $path;
  }
}

my $html = slurp('index.html');
my $list = join '', map { qq{  <link rel="modulepreload" href="$_">\n} } @order;
$html =~ s/(<!-- precarga:[^\n]*-->\n).*?(  <!-- fin precarga -->)/$1$list$2/s or die "index.html no tiene las marcas de precarga\n";
open my $out, '>:raw', 'index.html' or die;
print $out $html;
close $out;
print scalar(@order), " módulos\n";
