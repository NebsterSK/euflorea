<?php

use App\Models\Album;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

test('album pages render their title and description into the document head for crawlers', function () {
    $album = Album::factory()->create([
        'title' => 'Anna a Jakub',
        'description' => 'Lúčne kvety pod holým nebom.',
    ]);

    $this->get(route('gallery.show', $album->slug))
        ->assertSee('<title data-inertia="title">Anna a Jakub · Euflorea</title>', false)
        ->assertSee('content="Lúčne kvety pod holým nebom."', false)
        ->assertSee('property="og:title" content="Anna a Jakub · Euflorea"', false);
});

test('the homepage describes the studio as a florist in structured data', function () {
    $this->get(route('index'))
        ->assertSee('"@type":"Florist"', false)
        ->assertSee('rel="icon" href="/favicon.svg"', false);
});

test('pages are hidden from search engines outside production', function () {
    $this->get(route('index'))->assertSee('name="robots" content="none"', false);
});

test('the privacy page names the configured operator', function () {
    config(['site.operator.name' => 'Euflorea s.r.o.']);

    $this->get(route('privacy'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('site/privacy')
            ->where('operator.name', 'Euflorea s.r.o.'));
});

test('unknown pages show the branded 404 page', function () {
    $this->get('/neexistujuca-stranka')
        ->assertNotFound()
        ->assertSee('<title data-inertia="title">Stránka neexistuje · Euflorea</title>', false)
        ->assertInertia(fn (Assert $page) => $page
            ->component('site/error')
            ->where('status', 404));
});

test('too many requests show the branded 429 page', function () {
    Route::get('/test-429', fn () => abort(429))->middleware('web');

    $this->get('/test-429')
        ->assertStatus(429)
        ->assertInertia(fn (Assert $page) => $page
            ->component('site/error')
            ->where('status', 429));
});

test('an expired session redirects back with an error toast', function () {
    Route::post('/test-419', fn () => throw new TokenMismatchException)->middleware('web');

    $this->from('/kontakt')
        ->post('/test-419', ['name' => 'Anna'])
        ->assertRedirect('/kontakt')
        ->assertSessionHasInput('name', 'Anna');
});
