<?php

use App\Enums\AlbumType;
use App\Models\Album;
use App\Models\Photo;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected from the admin to the login page', function () {
    $album = Album::factory()->create();

    $this->get(route('dashboard'))->assertRedirect(route('login'));
    $this->get(route('admin.albums.index'))->assertRedirect(route('login'));
    $this->post(route('admin.albums.store'))->assertRedirect(route('login'));
    $this->delete(route('admin.albums.destroy', $album))->assertRedirect(route('login'));

    expect(Album::query()->count())->toBe(1);
});

test('any signed-in user can manage albums because the admin has no roles', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('admin.albums.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('admin/albums/index'));
});

test('the album list filters by title and type', function () {
    Album::factory()->create(['title' => 'Anna a Jakub']);
    Album::factory()->editorial()->create(['title' => 'Wild West']);
    Album::factory()->create(['title' => 'Barbora a Peter']);

    $this->actingAs(User::factory()->create())
        ->get(route('admin.albums.index', ['filter' => ['search' => 'anna']]))
        ->assertInertia(fn (Assert $page) => $page
            ->has('albums', 1)
            ->where('albums.0.title', 'Anna a Jakub'));

    $this->actingAs(User::factory()->create())
        ->get(route('admin.albums.index', ['filter' => ['type' => 'editorial']]))
        ->assertInertia(fn (Assert $page) => $page
            ->has('albums', 1)
            ->where('albums.0.title', 'Wild West'));
});

test('the album list defaults to the gallery order', function () {
    $older = Album::factory()->create(['sort_order' => 1, 'wedding_date' => '2025-01-01']);
    $newer = Album::factory()->create(['sort_order' => 1, 'wedding_date' => '2026-01-01']);

    $this->actingAs(User::factory()->create())
        ->get(route('admin.albums.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('albums.0.id', $newer->id)
            ->where('albums.1.id', $older->id));
});

test('creating an album derives the slug from the title and opens the editor', function () {
    $response = $this->actingAs(User::factory()->create())
        ->post(route('admin.albums.store'), [
            'title' => 'Kristína a Michal',
            'type' => 'wedding',
            'wedding_date' => '2025-06-14',
            'location' => 'Mojmírovce',
            'is_published' => '1',
        ]);

    $album = Album::query()->sole();

    $response->assertRedirect(route('admin.albums.edit', $album));
    expect($album->slug)->toBe('kristina-a-michal')
        ->and($album->type)->toBe(AlbumType::Wedding)
        ->and($album->is_published)->toBeTrue()
        ->and($album->wedding_date->format('Y-m-d'))->toBe('2025-06-14');
});

test('creating an album trims a trailing dash from a typed slug', function () {
    $this->actingAs(User::factory()->create())
        ->post(route('admin.albums.store'), [
            'title' => 'Anna a Jakub',
            'slug' => 'anna-a-jakub-',
            'type' => 'wedding',
        ]);

    expect(Album::query()->sole()->slug)->toBe('anna-a-jakub');
});

test('creating an album requires a title and a unique slug', function () {
    Album::factory()->create(['slug' => 'anna-a-jakub']);

    $this->actingAs(User::factory()->create())
        ->post(route('admin.albums.store'), ['title' => 'Anna a Jakub', 'type' => 'wedding'])
        ->assertSessionHasErrors('slug');

    $this->actingAs(User::factory()->create())
        ->post(route('admin.albums.store'), ['type' => 'wedding'])
        ->assertSessionHasErrors('title');

    expect(Album::query()->count())->toBe(1);
});

test('only one album can be the homepage carousel', function () {
    $previous = Album::factory()->homepageCarousel()->create();
    $album = Album::factory()->create();

    $this->actingAs(User::factory()->create())
        ->patch(route('admin.albums.update', $album), [
            'title' => $album->title,
            'slug' => $album->slug,
            'type' => 'wedding',
            'is_published' => '1',
            'is_homepage_carousel' => '1',
        ])
        ->assertSessionHasNoErrors();

    expect($album->refresh()->is_homepage_carousel)->toBeTrue()
        ->and($previous->refresh()->is_homepage_carousel)->toBeFalse();
});

test('the cover must be a photo of the same album', function () {
    $album = Album::factory()->create();
    $foreignPhoto = Photo::factory()->create();

    $this->actingAs(User::factory()->create())
        ->patch(route('admin.albums.cover', $album), ['photo_id' => $foreignPhoto->id])
        ->assertSessionHasErrors('photo_id');

    $ownPhoto = Photo::factory()->for($album)->create();

    $this->actingAs(User::factory()->create())
        ->patch(route('admin.albums.cover', $album), ['photo_id' => $ownPhoto->id])
        ->assertSessionHasNoErrors();

    expect($album->refresh()->cover_photo_id)->toBe($ownPhoto->id);
});

test('publishing toggles the album visibility', function () {
    $album = Album::factory()->draft()->create();

    $this->actingAs(User::factory()->create())
        ->patch(route('admin.albums.publish', $album), ['value' => true]);

    expect($album->refresh()->is_published)->toBeTrue();
});

test('moving an album swaps it with its neighbour', function () {
    $first = Album::factory()->create(['sort_order' => 1]);
    $second = Album::factory()->create(['sort_order' => 2]);
    $third = Album::factory()->create(['sort_order' => 3]);

    $this->actingAs(User::factory()->create())
        ->patch(route('admin.albums.move', $third), ['direction' => 'up']);

    expect(Album::query()->orderBy('sort_order')->pluck('id')->all())
        ->toBe([$first->id, $third->id, $second->id]);
});

test('deleting an album deletes its photos', function () {
    $album = Album::factory()->create();
    Photo::factory()->for($album)->count(2)->create();

    $this->actingAs(User::factory()->create())
        ->delete(route('admin.albums.destroy', $album))
        ->assertRedirect(route('admin.albums.index'));

    expect(Album::query()->count())->toBe(0)
        ->and(Photo::query()->count())->toBe(0);
});

test('deleting an album removes its photos files from both disks', function () {
    Storage::fake('originals');
    Storage::fake('public');

    $album = Album::factory()->create();
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('admin.photos.store', $album), [
        'photo' => UploadedFile::fake()->image('svadba.jpg', 800, 1200),
    ]);

    $media = Photo::query()->sole()->image();
    $originalPath = $media->getPathRelativeToRoot();
    $variantPath = $media->getPathRelativeToRoot('web');

    $this->actingAs($user)->delete(route('admin.albums.destroy', $album));

    Storage::disk('originals')->assertMissing($originalPath);
    Storage::disk('public')->assertMissing($variantPath);
});

test('updating an album keeps its cover photo and ignores a posted cover_photo_id', function () {
    $album = Album::factory()->create();
    $photo = Photo::factory()->for($album)->create();
    $album->update(['cover_photo_id' => $photo->id]);

    $this->actingAs(User::factory()->create())
        ->patch(route('admin.albums.update', $album), [
            'title' => 'Nový názov',
            'slug' => $album->slug,
            'type' => 'wedding',
            'is_published' => '1',
            'cover_photo_id' => 999999,
        ])
        ->assertSessionHasNoErrors();

    expect($album->refresh()->cover_photo_id)->toBe($photo->id)
        ->and($album->title)->toBe('Nový názov');
});

test('a failing write logs the error and flashes an error toast', function () {
    $album = Album::factory()->draft()->create();
    Album::updating(fn () => throw new RuntimeException('Disk on fire'));
    Log::spy();

    $this->actingAs(User::factory()->create())
        ->from(route('admin.albums.index'))
        ->patch(route('admin.albums.publish', $album), ['value' => true])
        ->assertRedirect(route('admin.albums.index'))
        ->assertInertiaFlash('toast', ['type' => 'error', 'message' => 'Zmenu sa nepodarilo uložiť.']);

    Log::shouldHaveReceived('error')->once()
        ->withArgs(fn (string $message, array $context) => $message === 'Zmenu sa nepodarilo uložiť.'
            && $context['exception_message'] === 'Disk on fire');
    expect($album->refresh()->is_published)->toBeFalse();
});

test('updating an album without the carousel flag clears it', function () {
    $album = Album::factory()->homepageCarousel()->create();

    $this->actingAs(User::factory()->create())
        ->patch(route('admin.albums.update', $album), [
            'title' => $album->title,
            'slug' => $album->slug,
            'type' => 'wedding',
            'is_published' => '1',
        ])
        ->assertSessionHasNoErrors();

    expect($album->refresh()->is_homepage_carousel)->toBeFalse();
});

test('moving an album at the edge of the list changes nothing', function () {
    $first = Album::factory()->create(['sort_order' => 1]);
    $last = Album::factory()->create(['sort_order' => 2]);
    $user = User::factory()->create();

    $this->actingAs($user)->patch(route('admin.albums.move', $first), ['direction' => 'up'])->assertRedirect();
    $this->actingAs($user)->patch(route('admin.albums.move', $last), ['direction' => 'down'])->assertRedirect();

    expect(Album::query()->orderBy('sort_order')->pluck('id')->all())->toBe([$first->id, $last->id])
        ->and($first->refresh()->sort_order)->toBe(1)
        ->and($last->refresh()->sort_order)->toBe(2);
});

test('unpublishing hides the album', function () {
    $album = Album::factory()->create();

    $this->actingAs(User::factory()->create())
        ->patch(route('admin.albums.publish', $album), ['value' => false])
        ->assertInertiaFlash('toast', ['type' => 'success', 'message' => 'Album je skrytý.']);

    expect($album->refresh()->is_published)->toBeFalse();
});
