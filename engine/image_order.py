if __package__:
    from .image_queries import _image_query_content_terms
else:
    from image_queries import _image_query_content_terms


def most_query_words_first(photos: list, queries: list) -> list:
    wanted = set(_image_query_content_terms(" ".join(queries)))
    return sorted(photos, key=lambda photo: len(wanted & _words_about(photo["meta"])), reverse=True)


def _words_about(meta: dict) -> set:
    return set(_image_query_content_terms(" ".join([meta.get("title", ""), *meta.get("tags", [])])))
