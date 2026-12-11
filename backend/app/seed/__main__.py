import sys

from app.seed import init_db_and_seed


def main() -> None:
    force = "--reset" in sys.argv
    result = init_db_and_seed(force_reset=force)
    print(result["message"])


if __name__ == "__main__":
    main()
